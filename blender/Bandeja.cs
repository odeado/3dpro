// Icono de 3DPro junto al reloj: abre el motor de Blender sin ventana y muestra
// los renders hechos. Lo compila MotorBlender.bat con lo que ya trae Windows.
//   Motor3DPro.exe [solo] "carpeta de 3DPro"     (solo = sin mostrar la ventanita)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Motor de render de 3DPro")]
[assembly: AssemblyProduct("3DPro")]

static class Look {
    public static readonly Color Back = Color.FromArgb(27, 28, 32), Card = Color.FromArgb(41, 43, 49), Hover = Color.FromArgb(56, 59, 67),
        Line = Color.FromArgb(58, 61, 69), Text = Color.FromArgb(238, 240, 244), Dim = Color.FromArgb(155, 161, 172), Orange = Color.FromArgb(240, 134, 58);
    public static float Scale = 1;
    public static int Px(float v) { return (int)Math.Round(v * Scale); }
    public static Font Font(float size, FontStyle style = FontStyle.Regular) { return new Font("Segoe UI", size * Scale, style, GraphicsUnit.Pixel); }
    public static GraphicsPath Round(RectangleF r, float radius) {
        float d = radius * 2;
        var p = new GraphicsPath();
        p.AddArc(r.X, r.Y, d, d, 180, 90);
        p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
        p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
        p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
        p.CloseFigure();
        return p;
    }
    static void Face(Graphics g, Color c, params PointF[] points) { using (var b = new SolidBrush(c)) g.FillPolygon(b, points); }
    // El cubo de 3DPro. part: 0 a 1 = anillo de avance, -1 = sin anillo
    public static Bitmap Cube(int size, bool awake, float part, bool fresh) {
        var bmp = new Bitmap(size, size, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp)) {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            float s = size;
            bool ring = part >= 0;
            float r = ring ? s * 0.25f : s * 0.45f, cx = s / 2, cy = s / 2, w = r * 0.87f, h = r / 2;
            PointF top = new PointF(cx, cy - r), right = new PointF(cx + w, cy - h), low = new PointF(cx + w, cy + h), bottom = new PointF(cx, cy + r),
                left = new PointF(cx - w, cy - h), deep = new PointF(cx - w, cy + h), mid = new PointF(cx, cy);
            Face(g, awake ? Color.FromArgb(255, 226, 194) : Color.FromArgb(214, 216, 220), top, right, mid, left);
            Face(g, awake ? Color.FromArgb(248, 164, 92) : Color.FromArgb(160, 164, 172), left, mid, bottom, deep);
            Face(g, awake ? Color.FromArgb(214, 100, 32) : Color.FromArgb(112, 116, 125), mid, right, low, bottom);
            if (ring) {
                float t = Math.Max(2, s * 0.13f);
                var box = new RectangleF(t / 2, t / 2, s - t - 0.5f, s - t - 0.5f);
                using (var p = new Pen(Color.FromArgb(110, 130, 140, 155), t)) g.DrawEllipse(p, box);
                using (var p = new Pen(Color.FromArgb(70, 214, 255), t)) g.DrawArc(p, box, -90, Math.Max(8, 360 * part));
            } else if (fresh) { // hay renders que todavia no se miraron
                float d = s * 0.42f;
                using (var b = new SolidBrush(Color.FromArgb(70, 214, 255))) g.FillEllipse(b, s - d, s - d, d - 0.5f, d - 0.5f);
            }
        }
        return bmp;
    }
    public static string When(DateTime t) {
        DateTime now = DateTime.Now;
        string hour = t.ToString("HH:mm");
        if (t.Date == now.Date) return "Hoy " + hour;
        if (t.Date == now.Date.AddDays(-1)) return "Ayer " + hour;
        return t.ToString("dd-MM-yyyy") + " " + hour;
    }
}

// ------------------------------------------------------------------- motor
class Engine {
    const string Base = "http://127.0.0.1:3917";
    readonly string root;
    public readonly string Gallery, Data;
    public volatile bool Alive, Busy, Opening;
    public volatile float Part;
    public volatile string Text = "", Card = "", Problem = "";
    bool old; // hay un motor abierto con la ventana negra de antes
    int opened = Environment.TickCount - 100000;

    public Engine(string root) {
        this.root = root;
        Gallery = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyPictures), "3DPro");
        Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "3DPro");
    }
    static string Ask(string path, bool post) {
        var q = (HttpWebRequest)WebRequest.Create(Base + path);
        q.Proxy = null;
        q.Timeout = 1500;
        q.Headers["Origin"] = "http://localhost";
        if (post) { q.Method = "POST"; q.ContentLength = 0; }
        using (var a = q.GetResponse()) using (var r = new StreamReader(a.GetResponseStream(), Encoding.UTF8)) return r.ReadToEnd();
    }
    public void Look() {
        try {
            var s = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(Ask("/estado?bandeja", false));
            Text = (string)s["text"];
            Card = (string)s["gpu"];
            Part = Convert.ToSingle(s["part"]);
            Busy = (bool)s["busy"];
            Alive = true;
            Opening = false;
            old = false;
            Problem = "";
        } catch (Exception e) {
            Alive = Busy = false;
            var web = e as WebException;
            if (web != null && web.Response != null) { // contesta, pero es el de antes
                web.Response.Close();
                old = true;
                Problem = "Cierra la ventana negra del motor anterior";
                return;
            }
            if (old) { old = false; Problem = ""; opened = Environment.TickCount - 100000; Open(); }
            if (Opening && Environment.TickCount - opened > 60000) { Opening = false; Problem = "Blender no abrió. Avísame con una captura."; }
        }
    }
    static string FindBlender() {
        string home = Path.Combine(Environment.GetEnvironmentVariable("ProgramW6432") ?? Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Blender Foundation");
        if (!Directory.Exists(home)) return null;
        return Directory.GetDirectories(home, "Blender *").Select(d => Path.Combine(d, "blender.exe")).Where(File.Exists)
            .OrderByDescending(f => { Version v; return Version.TryParse(Path.GetFileName(Path.GetDirectoryName(f)).Substring(8), out v) ? v : new Version(0, 0); }).FirstOrDefault();
    }
    public void Open() {
        if (Alive || old || Environment.TickCount - opened < 20000) return;
        string blender = FindBlender(), script = Path.Combine(root, "blender", "motor.py");
        if (blender == null) { Problem = "No encontré Blender en este computador"; return; }
        if (!File.Exists(script)) { Problem = "No encontré la carpeta de 3DPro"; return; }
        Problem = "";
        Opening = true;
        opened = Environment.TickCount;
        var start = new ProcessStartInfo(blender, "--background --factory-startup --python \"" + script + "\"") { UseShellExecute = false, CreateNoWindow = true };
        start.EnvironmentVariables["MOTOR3DPRO_CARPETA"] = Gallery;
        start.EnvironmentVariables["MOTOR3DPRO_REGISTRO"] = Path.Combine(Data, "motor.txt");
        try { Process.Start(start); } catch (Exception e) { Opening = false; Problem = "Blender no abrió: " + e.Message; }
    }
    public void Close() { try { Ask("/salir", true); } catch { } }
    public string Say() {
        if (Problem != "") return Problem;
        if (Busy) return "Renderizando" + (Part > 0 ? " " + Math.Round(Part * 100) + " %" : "…");
        if (Alive) return "Listo · " + Card.Replace("NVIDIA GeForce ", "");
        return Opening ? "Abriendo el motor…" : "En pausa. 3DPro lo despierta al renderizar";
    }
}

// ------------------------------------------------------------------ galeria
class Shot {
    public string File;
    public DateTime Time;
    public Image Mini;
    public bool Tried;
    public bool Video { get { return File.EndsWith(".mp4", StringComparison.OrdinalIgnoreCase); } }
}

class Panel3D : Form {
    readonly Engine engine;
    List<Shot> shots = new List<Shot>();
    int scroll, hover = -1;
    bool overFolder, menuOpen;
    public int HiddenAt;
    readonly ContextMenuStrip menu = new ContextMenuStrip();
    readonly Image logo;
    const int W = 392, H = 560, HEAD = 74, FOOT = 58, GAP = 12, CW = 178, CH = 100, ROW = 134;

    public Panel3D(Engine engine) {
        this.engine = engine;
        logo = Look.Cube(Look.Px(38), true, -1, false);
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        Text = "Renders de 3DPro";
        BackColor = Look.Back;
        SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true);
        ClientSize = new Size(Look.Px(W), Look.Px(H));
        KeyPreview = true;
        KeyDown += (s, e) => { if (e.KeyCode == Keys.Escape) Hide(); };
        Deactivate += (s, e) => { if (!menuOpen) Hide(); };
        VisibleChanged += (s, e) => { if (!Visible) HiddenAt = Environment.TickCount; };
        menu.Closed += (s, e) => { menuOpen = false; };
    }
    protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ClassStyle |= 0x20000; p.ExStyle |= 0x80; return p; } } // sombra, y fuera de Alt+Tab
    protected override void OnHandleCreated(EventArgs e) {
        base.OnHandleCreated(e);
        try { int round = 2; DwmSetWindowAttribute(Handle, 33, ref round, 4); } catch { } // esquinas redondas de Windows 11
    }
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int what, ref int value, int size);

    public void Pop() {
        scroll = 0;
        hover = -1;
        var area = Screen.PrimaryScreen.WorkingArea;
        Location = new Point(area.Right - Width - Look.Px(12), area.Bottom - Height - Look.Px(12));
        Reload();
        Show();
        Activate();
    }
    public DateTime Newest { get { return shots.Count > 0 ? shots[0].Time : DateTime.MinValue; } }
    public void Reload() {
        var old = shots.ToDictionary(s => s.File + s.Time.Ticks);
        var list = new List<Shot>();
        try {
            foreach (var f in new DirectoryInfo(engine.Gallery).GetFiles()) {
                string x = f.Extension.ToLowerInvariant();
                if (x != ".png" && x != ".mp4") continue;
                Shot s;
                if (old.TryGetValue(f.FullName + f.LastWriteTime.Ticks, out s)) old.Remove(f.FullName + f.LastWriteTime.Ticks);
                else s = new Shot { File = f.FullName, Time = f.LastWriteTime };
                list.Add(s);
            }
        } catch (DirectoryNotFoundException) { }
        foreach (var s in old.Values) if (s.Mini != null) s.Mini.Dispose();
        shots = list.OrderByDescending(s => s.Time).ToList();
        scroll = Math.Max(0, Math.Min(scroll, MaxScroll));
        Invalidate();
    }
    // las miniaturas se hacen aparte, para que la ventana abra al tiro
    public void LoadMinis() {
        foreach (var s in shots.Take(60).Where(x => !x.Tried).ToList()) {
            var shot = s;
            shot.Tried = true;
            string from = shot.Video ? Path.Combine(engine.Gallery, ".mini", Path.GetFileName(shot.File) + ".png") : shot.File;
            ThreadPool.QueueUserWorkItem(_ => {
                try {
                    Bitmap mini;
                    using (var stream = new MemoryStream(File.ReadAllBytes(from))) using (var full = Image.FromStream(stream)) mini = Crop(full, Look.Px(CW), Look.Px(CH));
                    BeginInvoke((Action)(() => { shot.Mini = mini; Invalidate(); }));
                } catch { }
            });
        }
    }
    static Bitmap Crop(Image full, int w, int h) {
        var mini = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        float k = Math.Max(w / (float)full.Width, h / (float)full.Height), fw = full.Width * k, fh = full.Height * k;
        using (var g = Graphics.FromImage(mini)) {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.DrawImage(full, (w - fw) / 2, (h - fh) / 2, fw, fh);
        }
        return mini;
    }

    int Rows { get { return (shots.Count + 1) / 2; } }
    int MaxScroll { get { return Math.Max(0, Look.Px(Rows * ROW + GAP) - (ClientSize.Height - Look.Px(HEAD + FOOT))); } }
    RectangleF CardAt(int i) { return new RectangleF(Look.Px(GAP + i % 2 * (CW + GAP)), Look.Px(HEAD + GAP + i / 2 * ROW) - scroll, Look.Px(CW), Look.Px(CH)); }
    RectangleF FolderBox { get { return new RectangleF(Look.Px(GAP), ClientSize.Height - Look.Px(FOOT - 10), ClientSize.Width - Look.Px(GAP * 2), Look.Px(FOOT - 22)); } }

    protected override void OnPaint(PaintEventArgs e) {
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;
        g.Clear(Look.Back);
        var center = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
        using (var small = Look.Font(12)) using (var dim = new SolidBrush(Look.Dim)) using (var white = new SolidBrush(Look.Text)) {
            for (int i = 0; i < shots.Count; i++) {
                var r = CardAt(i);
                if (r.Bottom + Look.Px(30) < Look.Px(HEAD) || r.Y > FolderBox.Y) continue;
                using (var path = Look.Round(r, Look.Px(8))) {
                    using (var b = new SolidBrush(Look.Card)) g.FillPath(b, path);
                    if (shots[i].Mini != null) using (var b = new TextureBrush(shots[i].Mini, WrapMode.Clamp)) { b.TranslateTransform(r.X, r.Y); g.FillPath(b, path); }
                    using (var p = new Pen(i == hover ? Look.Orange : Look.Line, i == hover ? Look.Px(2) : 1)) g.DrawPath(p, path);
                }
                if (shots[i].Video) {
                    float d = Look.Px(34), x = r.X + (r.Width - d) / 2, y = r.Y + (r.Height - d) / 2;
                    using (var b = new SolidBrush(Color.FromArgb(170, 0, 0, 0))) g.FillEllipse(b, x, y, d, d);
                    g.FillPolygon(white, new[] { new PointF(x + d * 0.39f, y + d * 0.29f), new PointF(x + d * 0.73f, y + d * 0.5f), new PointF(x + d * 0.39f, y + d * 0.71f) });
                }
                g.DrawString((shots[i].Video ? "Video · " : "") + Look.When(shots[i].Time), small, i == hover ? white : dim, r.X + Look.Px(1), r.Bottom + Look.Px(6));
            }
            if (shots.Count == 0) using (var f = Look.Font(14)) {
                var hole = new RectangleF(Look.Px(40), Look.Px(HEAD), ClientSize.Width - Look.Px(80), ClientSize.Height - Look.Px(HEAD + FOOT));
                g.DrawString("Aquí van a aparecer tus renders.\n\nEn 3DPro toca Render y elige Blender.", f, dim, hole, center);
            }
            // barra de desplazamiento finita
            if (MaxScroll > 0) {
                float space = ClientSize.Height - Look.Px(HEAD + FOOT), tall = Math.Max(Look.Px(30), space * space / (space + MaxScroll));
                using (var b = new SolidBrush(Look.Line)) using (var p = Look.Round(new RectangleF(ClientSize.Width - Look.Px(7), Look.Px(HEAD) + (space - tall) * scroll / MaxScroll, Look.Px(4), tall), Look.Px(2))) g.FillPath(b, p);
            }
            // arriba y abajo tapan lo que se desplaza
            using (var b = new SolidBrush(Look.Back)) {
                g.FillRectangle(b, 0, 0, ClientSize.Width, Look.Px(HEAD));
                g.FillRectangle(b, 0, ClientSize.Height - Look.Px(FOOT), ClientSize.Width, Look.Px(FOOT));
            }
            g.DrawImage(logo, Look.Px(14), Look.Px(16), logo.Width, logo.Height);
            using (var f = Look.Font(17, FontStyle.Bold)) g.DrawString("Renders de 3DPro", f, white, Look.Px(60), Look.Px(13));
            float dot = Look.Px(8);
            using (var b = new SolidBrush(engine.Problem != "" ? Color.FromArgb(240, 90, 80) : engine.Busy ? Color.FromArgb(70, 214, 255) : engine.Alive ? Color.FromArgb(98, 206, 120) : Look.Dim)) g.FillEllipse(b, Look.Px(63), Look.Px(44), dot, dot);
            using (var f = Look.Font(12.5f)) g.DrawString(engine.Say(), f, dim, Look.Px(74), Look.Px(39));
            float line = Look.Px(3), y0 = Look.Px(HEAD) - line;
            using (var b = new SolidBrush(Look.Card)) g.FillRectangle(b, 0, y0, ClientSize.Width, line);
            if (engine.Busy) using (var b = new SolidBrush(Color.FromArgb(70, 214, 255))) g.FillRectangle(b, 0, y0, ClientSize.Width * Math.Max(0.02f, engine.Part), line);
            using (var path = Look.Round(FolderBox, Look.Px(8))) using (var b = new SolidBrush(overFolder ? Look.Hover : Look.Card)) g.FillPath(b, path);
            using (var f = Look.Font(13)) g.DrawString("Abrir carpeta", f, white, FolderBox, center);
        }
        using (var p = new Pen(Look.Line)) g.DrawRectangle(p, 0, 0, ClientSize.Width - 1, ClientSize.Height - 1);
    }

    int Find(Point at) {
        if (at.Y < Look.Px(HEAD) || at.Y > ClientSize.Height - Look.Px(FOOT)) return -1;
        for (int i = 0; i < shots.Count; i++) { var r = CardAt(i); r.Height += Look.Px(26); if (r.Contains(at)) return i; }
        return -1;
    }
    protected override void OnMouseMove(MouseEventArgs e) {
        int now = Find(e.Location);
        bool over = FolderBox.Contains(e.Location);
        if (now != hover || over != overFolder) { hover = now; overFolder = over; Cursor = now >= 0 || over ? Cursors.Hand : Cursors.Default; Invalidate(); }
    }
    protected override void OnMouseLeave(EventArgs e) { if (!menuOpen) { hover = -1; overFolder = false; Invalidate(); } }
    protected override void OnMouseWheel(MouseEventArgs e) { scroll = Math.Max(0, Math.Min(MaxScroll, scroll - e.Delta * Look.Px(ROW) / 240)); hover = Find(e.Location); Invalidate(); }
    protected override void OnMouseUp(MouseEventArgs e) {
        if (FolderBox.Contains(e.Location)) { OpenFolder(); return; }
        int i = Find(e.Location);
        if (i < 0) return;
        var shot = shots[i];
        if (e.Button == MouseButtons.Left) { Run(shot.File, null); Hide(); return; }
        if (e.Button != MouseButtons.Right) return;
        menu.Items.Clear();
        menu.Items.Add("Abrir", null, (s, a) => { Run(shot.File, null); Hide(); });
        menu.Items.Add("Mostrar en la carpeta", null, (s, a) => { Run("explorer.exe", "/select,\"" + shot.File + "\""); Hide(); });
        if (!shot.Video) menu.Items.Add("Copiar imagen", null, (s, a) => { try { using (var img = Image.FromFile(shot.File)) Clipboard.SetImage(img); } catch { } });
        menu.Items.Add("Mandar a la papelera", null, (s, a) => { Bin.Send(shot.File, Handle); Reload(); LoadMinis(); });
        menuOpen = true;
        menu.Show(this, e.Location);
    }
    public void OpenFolder() { Directory.CreateDirectory(engine.Gallery); Run(engine.Gallery, null); Hide(); }
    static void Run(string what, string args) { try { Process.Start(new ProcessStartInfo(what, args ?? "") { UseShellExecute = true }); } catch { } }
}

static class Bin {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct Op { public IntPtr hwnd; public uint func; public string from, to; public ushort flags; public bool aborted; public IntPtr map; public string title; }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHFileOperation(ref Op op);
    // 3 = borrar; 0x40 = a la papelera (se puede recuperar)
    public static void Send(string file, IntPtr owner) { var op = new Op { hwnd = owner, func = 3, from = file + "\0\0", flags = 0x40 | 0x10 }; try { SHFileOperation(ref op); } catch { } }
}

// ------------------------------------------------------------------- icono
class Tray : ApplicationContext {
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run", RunName = "Motor 3DPro";
    readonly NotifyIcon icon = new NotifyIcon();
    readonly Engine engine;
    readonly Panel3D panel;
    readonly System.Windows.Forms.Timer clock = new System.Windows.Forms.Timer();
    readonly EventWaitHandle wake, show, quit;
    volatile bool looking, wakeAsked;
    string drawn = "";
    DateTime seen;
    int turn;
    [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr h);

    public Tray(string root, bool quiet, EventWaitHandle wake, EventWaitHandle show, EventWaitHandle quit) {
        this.quit = quit;
        this.wake = wake;
        this.show = show;
        engine = new Engine(root);
        Directory.CreateDirectory(engine.Data);
        panel = new Panel3D(engine);
        var made = panel.Handle; // para poder avisarle desde otros hilos
        panel.Reload();
        seen = panel.Newest;
        var menu = new ContextMenuStrip();
        menu.Items.Add("Ver mis renders", null, (s, e) => Pop());
        menu.Items.Add("Abrir carpeta", null, (s, e) => panel.OpenFolder());
        var boot = new ToolStripMenuItem("Abrir al prender el computador") { CheckOnClick = true };
        boot.Click += (s, e) => {
            using (var k = Registry.CurrentUser.CreateSubKey(RunKey)) {
                if (boot.Checked) k.SetValue(RunName, "\"" + Application.ExecutablePath + "\" solo \"" + root + "\""); else k.DeleteValue(RunName, false);
            }
        };
        menu.Opening += (s, e) => { using (var k = Registry.CurrentUser.OpenSubKey(RunKey)) boot.Checked = k != null && k.GetValue(RunName) != null; };
        menu.Items.Add(boot);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Cerrar el motor", null, (s, e) => Quit());
        icon.ContextMenuStrip = menu;
        icon.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) { if (panel.Visible || Environment.TickCount - panel.HiddenAt < 300) panel.Hide(); else Pop(); } };
        Draw();
        icon.Visible = true;
        clock.Interval = 500;
        clock.Tick += (s, e) => Tick();
        clock.Start();
        wakeAsked = true;
        if (!quiet) Pop();
    }
    void Pop() { panel.Pop(); panel.LoadMinis(); seen = panel.Newest; Draw(); }
    void Tick() {
        if (wake.WaitOne(0)) wakeAsked = true;
        if (show.WaitOne(0)) Pop();
        if (quit.WaitOne(0)) { Leave(); return; }
        turn++;
        // mirar seguido solo cuando hace falta
        if (!looking && (wakeAsked || engine.Busy || engine.Opening || panel.Visible || turn % 4 == 0)) {
            looking = true;
            bool open = wakeAsked;
            wakeAsked = false;
            ThreadPool.QueueUserWorkItem(_ => { try { engine.Look(); if (open) engine.Open(); } finally { looking = false; } });
        }
        if (turn % 4 == 0) {
            panel.Reload();
            if (panel.Visible) { panel.LoadMinis(); seen = panel.Newest; }
        } else if (panel.Visible) panel.Invalidate();
        Draw();
    }
    void Draw() {
        bool fresh = panel.Newest > seen;
        string now = (engine.Alive || engine.Opening) + " " + (engine.Busy ? (int)(engine.Part * 24) : -1) + " " + fresh;
        string tip = "3DPro: " + engine.Say();
        icon.Text = tip.Length > 63 ? tip.Substring(0, 62) + "…" : tip;
        if (now == drawn) return;
        drawn = now;
        using (var b = Look.Cube(Math.Max(16, SystemInformation.SmallIconSize.Width), engine.Alive || engine.Opening, engine.Busy ? engine.Part : -1, fresh)) {
            IntPtr h = b.GetHicon();
            var old = icon.Icon;
            using (var i = Icon.FromHandle(h)) icon.Icon = (Icon)i.Clone();
            try { DestroyIcon(h); } catch { }
            if (old != null) old.Dispose();
        }
    }
    void Quit() {
        if (engine.Busy && MessageBox.Show("Hay un render en curso y se va a perder. ¿Cerrar igual?", "Motor de 3DPro", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
        Leave();
    }
    void Leave() {
        clock.Stop();
        icon.Visible = false;
        engine.Close();
        ExitThread();
    }
}

static class Program {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [STAThread]
    static int Main(string[] args) {
        if (args.Length > 0 && args[0] == "prueba") return 0; // MotorBlender.bat mira si Windows lo deja correr
        if (args.Length > 0 && args[0] == "cerrar") { // antes de ponerlo al dia
            EventWaitHandle e;
            for (int i = 0; i < 40 && EventWaitHandle.TryOpenExisting("Motor3DPro-cerrar", out e); i++) { e.Set(); e.Dispose(); Thread.Sleep(200); }
            return 0;
        }
        bool quiet = args.Length > 0 && args[0] == "solo";
        string root = args.LastOrDefault(a => a != "solo") ?? @"C:\Scripts\3DPro";
        bool first;
        using (var wake = new EventWaitHandle(false, EventResetMode.AutoReset, "Motor3DPro-despertar", out first))
        using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, "Motor3DPro-mostrar"))
        using (var quit = new EventWaitHandle(false, EventResetMode.AutoReset, "Motor3DPro-cerrar")) {
            if (!first) { wake.Set(); if (!quiet) show.Set(); return 0; } // ya hay uno junto al reloj
            try { SetProcessDPIAware(); } catch { }
            using (var g = Graphics.FromHwnd(IntPtr.Zero)) Look.Scale = g.DpiX / 96f;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new Tray(root, quiet, wake, show, quit));
        }
        return 0;
    }
}
