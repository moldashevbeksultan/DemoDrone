using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("DRONE LAB")]
[assembly: AssemblyProduct("DRONE LAB Classroom")]
[assembly: AssemblyVersion("1.0.0.0")]

class Setup {
    static string Quote(string path) { return "\"" + path + "\""; }
    static int Run(string exe, string args, string cwd) {
        using (var p = Process.Start(new ProcessStartInfo(exe,args) {
            WorkingDirectory=cwd, UseShellExecute=false
        })) {
            p.WaitForExit();
            return p.ExitCode;
        }
    }
    [STAThread]
    static int Main(string[] args) {
        bool test=args.Length==4 && args[0]=="--test";
        string root=test ? Path.GetFullPath(args[1]) :
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","DroneLab");
        try {
            if (!Environment.Is64BitProcess || (!test && args.Length!=0))
                throw new Exception("Запустите установщик без параметров в Windows x64.");
            using(var mutex=new Mutex(false,@"Local\DroneLabSetup")) {
                if(!mutex.WaitOne(0)) throw new Exception("Установка уже выполняется.");
                Console.Title="DRONE LAB";
                Console.WriteLine("DRONE LAB    1/3    Распаковка приложения...");
                Directory.CreateDirectory(root);
                string app=Path.Combine(root,"versions",Guid.NewGuid().ToString("N").Substring(0,12));
                Directory.CreateDirectory(app);
                using(var data=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload"))
                using(var zip=new ZipArchive(data,ZipArchiveMode.Read)) zip.ExtractToDirectory(app);
                Console.WriteLine("2/3    Проверка компонентов Windows...");
                var sys=Environment.SystemDirectory;
                if (!File.Exists(Path.Combine(sys,"vcruntime140_1.dll")) ||
                    !File.Exists(Path.Combine(sys,"vcruntime140.dll")) ||
                    !File.Exists(Path.Combine(sys,"msvcp140.dll"))) {
                    if(test) throw new Exception("Microsoft Visual C++ runtime missing on test host");
                    int rc=Run(Path.Combine(app,"vc.exe"),"/install /passive /norestart",app);
                    if(rc==3010) throw new Exception("Перезагрузите Windows и повторите установку.");
                    if(rc!=0 && rc!=1638) throw new Exception("Microsoft Visual C++: "+rc);
                }
                Console.WriteLine("3/3    Подготовка базы и запуск. Дождитесь открытия браузера.");
                string options="-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "+
                    Quote(Path.Combine(app,"infra","install.ps1"))+" -InstallRoot "+Quote(root);
                if(test) options+=" -TestMode -Port "+int.Parse(args[2])+" -DatabasePort "+int.Parse(args[3]);
                if(Run(Path.Combine(sys,@"WindowsPowerShell\v1.0\powershell.exe"),options,app)!=0)
                    throw new Exception("Не удалось завершить установку. Подробности в "+Path.Combine(root,"install.log"));
                if(!test) MessageBox.Show("Приложение запущено. На рабочем столе есть ярлык DRONE LAB.\n\nЛогин и пароль откройте через ярлык «DRONE LAB - Вход преподавателя». Не показывайте пароль на проекторе.\n\nДля подключения студентов откройте «DRONE LAB - Доступ по Wi-Fi» и подтвердите запрос Windows.","DRONE LAB");
                return 0;
            }
        } catch(Exception ex) {
            Console.Error.WriteLine(ex.Message);
            if(!test) MessageBox.Show(ex.Message,"DRONE LAB",MessageBoxButtons.OK,MessageBoxIcon.Error);
            return 1;
        }
    }
}
