using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

// Windows pins and user-created shortcuts may still name an earlier app directory.
internal static class PreviousLauncher {
    [DllImport("kernel32.dll", ExactSpelling=true)] static extern IntPtr GetCommandLineW();
    [DllImport("shlwapi.dll", ExactSpelling=true)] static extern IntPtr PathGetArgsW(IntPtr commandLine);

    [STAThread] static int Main() {
        try {
            var previous = new DirectoryInfo(AppDomain.CurrentDomain.BaseDirectory);
            var target = Path.Combine(previous.Parent.FullName, "app-" + BuildVersion.Value, "DigitalWave.exe");
            if (String.Equals(target, Application.ExecutablePath, StringComparison.OrdinalIgnoreCase))
                throw new IOException("Run the DigitalWave installer and select Repair.");
            var arguments = Marshal.PtrToStringUni(PathGetArgsW(GetCommandLineW()));
            using (Process.Start(new ProcessStartInfo(target, arguments) {
                UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(target)
            })) {}
            return 0;
        } catch (Exception error) {
            MessageBox.Show("Could not open DigitalWave " + BuildVersion.Value + ".\n\n" + error.Message, "DigitalWave");
            return 1;
        }
    }
}
