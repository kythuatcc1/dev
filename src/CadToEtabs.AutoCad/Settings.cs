using System;
using System.IO;
using System.Xml.Serialization;
using CadToEtabs.Core;

namespace CadToEtabs.AutoCad
{
    /// <summary>Lưu / nạp thông số bảng điều khiển để lần sau mở lại vẫn còn.</summary>
    public static class SettingsStore
    {
        static string PathFile => System.IO.Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "CadToEtabs", "settings.xml");

        public static BuildSettings Load()
        {
            try
            {
                using var f = File.OpenRead(PathFile);
                return (BuildSettings)new XmlSerializer(typeof(BuildSettings)).Deserialize(f);
            }
            catch { return new BuildSettings(); }
        }

        public static void Save(BuildSettings s)
        {
            try
            {
                Directory.CreateDirectory(System.IO.Path.GetDirectoryName(PathFile));
                using var f = File.Create(PathFile);
                new XmlSerializer(typeof(BuildSettings)).Serialize(f, s);
            }
            catch { /* không chặn công việc nếu không ghi được */ }
        }
    }
}
