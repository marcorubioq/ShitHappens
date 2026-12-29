using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Shit Happens - Playtest")]
[assembly: AssemblyProduct("Shit Happens")]
[assembly: AssemblyVersion("0.4.0.0")]

internal static class Launcher
{
    [STAThread]
    private static int Main(string[] args)
    {
        bool headless = args.Length == 2 && args[0] == "--headless";
        try
        {
            string root = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "juego");
            if (!File.Exists(Path.Combine(root, "index.html")))
                throw new InvalidOperationException("Extrae todo el ZIP antes de abrir Jugar.exe. La carpeta juego debe estar junto al lanzador.");

            using (StaticServer server = new StaticServer(root))
            {
                if (headless)
                {
                    // Packaging verification only: no browser, windows or global settings.
                    string status = Path.GetFullPath(args[1]);
                    File.WriteAllText(status, server.Url);
                    while (!File.Exists(status + ".stop")) Thread.Sleep(100);
                }
                else
                {
                    Application.EnableVisualStyles();
                    Application.SetCompatibleTextRenderingDefault(false);
                    Application.Run(new PlaytestWindow(server.Url));
                }
            }
            return 0;
        }
        catch (Exception error)
        {
            if (headless) File.WriteAllText(Path.GetFullPath(args[1]) + ".error", error.ToString());
            else MessageBox.Show(error.Message, "Shit Happens", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}

internal sealed class PlaytestWindow : Form
{
    private readonly string url;
    private readonly Label status;

    public PlaytestWindow(string url)
    {
        this.url = url;
        Text = "Shit Happens - P2P 10 jugadores";
        ClientSize = new Size(490, 230);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        Font = new Font("Segoe UI", 10);

        Label title = new Label { Text = "SHIT HAPPENS", Location = new Point(24, 20), AutoSize = true, Font = new Font("Segoe UI", 18, FontStyle.Bold) };
        status = new Label { Text = "Abriendo el juego en tu navegador...", Location = new Point(26, 68), Size = new Size(440, 28) };
        Label instructions = new Label { Text = "Deja esta ventana abierta mientras juegas.\nP2P: usa el mismo servidor de salas que tus amigos.", Location = new Point(26, 101), Size = new Size(440, 52) };
        LinkLabel address = new LinkLabel { Text = url, Location = new Point(26, 151), AutoSize = true };
        address.LinkClicked += delegate { OpenGame(); };
        Button open = new Button { Text = "Abrir juego", Location = new Point(26, 184), Size = new Size(150, 32) };
        open.Click += delegate { OpenGame(); };
        Button close = new Button { Text = "Cerrar", Location = new Point(332, 184), Size = new Size(130, 32) };
        close.Click += delegate { Close(); };
        Controls.AddRange(new Control[] { title, status, instructions, address, open, close });
        Shown += delegate { OpenGame(); };
    }

    private void OpenGame()
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            status.Text = "Juego listo. Puedes volver a abrirlo con el boton de abajo.";
        }
        catch
        {
            status.Text = "Copia la direccion de abajo en un navegador con WebGL2.";
        }
    }
}
