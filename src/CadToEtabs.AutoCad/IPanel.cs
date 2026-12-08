using System;
using System.Collections.Generic;
using System.Globalization;
using Autodesk.AutoCAD.DatabaseServices;
using CadToEtabs.Core;

namespace CadToEtabs.AutoCad
{
    /// <summary>Giao diện mà plugin cần ở bảng điều khiển (có 3 bản: WinForms cũ, WPF, WebView2).</summary>
    public interface IPanel
    {
        BuildSettings Read(bool refreshStory = true);
        bool AutoSync { get; }
        bool AutoCreate { get; }
        bool DeleteInEtabs { get; }
        bool ZoomEtabs { get; }
        event Action<bool> AutoSyncChanged;
        void SetStatus(string text);
        void SetHeartbeat(string text);
        void FillLayers(IEnumerable<string> layers);
    }

    /// <summary>Phần dùng chung của mọi giao diện: đọc tầng / vật liệu từ ETABS.</summary>
    public static class PanelCommon
    {
        public class StoryResult
        {
            public bool OkZ, OkH; public double Z, H; public string Message = "";
        }

        public class Lists
        {
            public string Model = ""; public IList<string> Stories, Materials, Springs;
        }

        public static Lists Connect()
        {
            var g = Plugin.Gateway();
            var model = g.Connect();
            return new Lists { Model = model, Stories = g.GetStories(), Materials = g.GetMaterials(), Springs = g.GetPointSprings() };
        }

        public static StoryResult LoadStory(string story)
        {
            var r = new StoryResult();
            if (string.IsNullOrEmpty(story)) return r;
            var g = Plugin.Gateway(); g.Connect();
            r.OkZ = g.TryGetStoryElevation(story, out r.Z); r.OkH = g.TryGetStoryHeight(story, out r.H);
            r.Message = $"Tầng {story} (theo ETABS): cao độ {(r.OkZ ? r.Z.ToString("0.###", CultureInfo.InvariantCulture) : "?")} m"
                + (r.OkH ? $", cao tầng {r.H.ToString("0.###", CultureInfo.InvariantCulture)} m." : ". Không xác định được cao tầng (tầng thấp nhất?) → nhập tay.");
            return r;
        }

        public static double D(string s, string field)
        {
            if (!double.TryParse((s ?? "").Trim().Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var v))
                throw new FormatException($"Ô \"{field}\" không phải số: \"{s}\"");
            return v;
        }

        public static double DOrNaN(string s) =>
            double.TryParse((s ?? "").Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var v) ? v : double.NaN;
    }
}
