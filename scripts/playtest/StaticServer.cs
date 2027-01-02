using System;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;

// Static files on loopback only. No accounts, uploads, shell commands or URL reservations.
internal sealed class StaticServer : IDisposable
{
    private readonly string root;
    private readonly TcpListener listener;
    private readonly Thread acceptThread;
    private readonly Semaphore slots = new Semaphore(16, 16);
    private volatile bool running = true;
    public readonly string Url;

    public StaticServer(string directory)
    {
        // Trim and Split take arrays: .NET Framework lacks the single char overloads
        // that other compilers pick, and Jugar.exe then fails to start.
        root = Path.GetFullPath(directory).TrimEnd(new[] { Path.DirectorySeparatorChar }) + Path.DirectorySeparatorChar;
        listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        int port = ((IPEndPoint)listener.LocalEndpoint).Port;
        Url = "http://127.0.0.1:" + port.ToString(CultureInfo.InvariantCulture) + "/";
        acceptThread = new Thread(Accept) { IsBackground = true };
        acceptThread.Start();
    }

    private void Accept()
    {
        while (running)
        {
            TcpClient client;
            try { client = listener.AcceptTcpClient(); }
            catch (SocketException) { if (!running) return; continue; }
            catch (ObjectDisposedException) { return; }
            if (!slots.WaitOne(0)) { client.Close(); continue; }
            ThreadPool.QueueUserWorkItem(delegate
            {
                try { using (client) Serve(client); }
                catch (IOException) { }
                catch (SocketException) { }
                catch (UnauthorizedAccessException) { }
                finally { slots.Release(); }
            });
        }
    }

    private static string ReadLine(NetworkStream stream)
    {
        StringBuilder line = new StringBuilder();
        while (line.Length < 8192)
        {
            int value = stream.ReadByte();
            if (value < 0) return null;
            if (value == 10) return line.ToString().TrimEnd(new[] { '\r' });
            line.Append((char)value);
        }
        throw new IOException("Request line too long.");
    }

    private void Serve(TcpClient client)
    {
        using (NetworkStream stream = client.GetStream())
        {
            stream.ReadTimeout = 5000;
            stream.WriteTimeout = 15000;
            string first = ReadLine(stream);
            if (first == null) return;
            string[] request = first.Split(new[] { ' ' });
            if (request.Length != 3 || !request[2].StartsWith("HTTP/1.")) { Error(stream, 400, "Bad Request"); return; }
            bool head = request[0] == "HEAD";
            string host = null;
            int size = first.Length;
            while (true)
            {
                string line = ReadLine(stream);
                if (line == null) return;
                size += line.Length;
                if (size > 16384) { Error(stream, 431, "Request Header Fields Too Large"); return; }
                if (line.Length == 0) break;
                if (line.StartsWith("Host:", StringComparison.OrdinalIgnoreCase)) host = line.Substring(5).Trim();
            }
            if (!String.Equals(host, new Uri(Url).Authority, StringComparison.OrdinalIgnoreCase)) { Error(stream, 403, "Forbidden"); return; }
            if (request[0] != "GET" && !head) { Error(stream, 405, "Method Not Allowed"); return; }
            string target = request[1].Split(new[] { '?' })[0];
            if (!target.StartsWith("/")) { Error(stream, 400, "Bad Request"); return; }
            string file;
            try
            {
                target = Uri.UnescapeDataString(target);
                if (target.IndexOf('\0') >= 0) { Error(stream, 400, "Bad Request"); return; }
                string relative = target.TrimStart(new[] { '/' }).Replace('/', Path.DirectorySeparatorChar);
                if (relative.Length == 0) relative = "index.html";
                file = Path.GetFullPath(Path.Combine(root, relative));
            }
            catch (UriFormatException) { Error(stream, 400, "Bad Request"); return; }
            catch (ArgumentException) { Error(stream, 400, "Bad Request"); return; }
            catch (NotSupportedException) { Error(stream, 400, "Bad Request"); return; }
            if (!file.StartsWith(root, StringComparison.OrdinalIgnoreCase)) { Error(stream, 403, "Forbidden"); return; }
            if (!File.Exists(file)) { Error(stream, 404, "Not Found"); return; }
            using (FileStream content = File.OpenRead(file))
            {
                Header(stream, 200, "OK", Mime(file), content.Length);
                if (!head) content.CopyTo(stream);
            }
        }
    }

    private static string Mime(string file)
    {
        switch (Path.GetExtension(file).ToLowerInvariant())
        {
            case ".html": return "text/html; charset=utf-8";
            case ".js": return "text/javascript; charset=utf-8";
            case ".css": return "text/css; charset=utf-8";
            case ".json": return "application/json";
            case ".wasm": return "application/wasm";
            case ".svg": return "image/svg+xml";
            case ".wav": return "audio/wav";
            case ".mp3": return "audio/mpeg";
            case ".png": return "image/png";
            case ".ico": return "image/x-icon";
            default: return "application/octet-stream";
        }
    }

    private static void Header(NetworkStream stream, int code, string message, string type, long length)
    {
        string text = "HTTP/1.1 " + code + " " + message + "\r\nContent-Type: " + type + "\r\nContent-Length: " + length.ToString(CultureInfo.InvariantCulture) + "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n";
        byte[] bytes = Encoding.ASCII.GetBytes(text);
        stream.Write(bytes, 0, bytes.Length);
    }

    private static void Error(NetworkStream stream, int code, string message)
    {
        byte[] body = Encoding.UTF8.GetBytes(message);
        Header(stream, code, message, "text/plain; charset=utf-8", body.Length);
        stream.Write(body, 0, body.Length);
    }

    public void Dispose()
    {
        running = false;
        listener.Stop();
        acceptThread.Join(1000);
    }
}
