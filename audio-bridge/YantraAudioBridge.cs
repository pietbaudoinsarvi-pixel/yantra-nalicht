// Yantra Nalicht · Native Windows WASAPI Loopback Audio Bridge
// Zero-dependency .NET Framework 4.x CoreAudio loopback + 2048-pt FFT WebSocket server on 127.0.0.1:4791.
// Automatically follows Tidal (or any active Windows output, including multi-device USB interfaces
// like ZOOM L-12 Audio, Realtek, HDMI, and Bluetooth) and streams AnalyserNode-compatible 60fps
// spectrum + RMS binary frames directly to Yantra Nalicht with zero browser share dialogs.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

namespace YantraAudioBridge
{
    // =========================================================================
    // Windows CoreAudio / WASAPI COM Interop
    // =========================================================================
    [Guid("BCDE0395-E52F-467C-8E3D-C4579291692E"), ComImport]
    class MMDeviceEnumeratorCom { }

    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IMMDeviceCollection ppDevices);
        [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
    }

    [Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IMMDeviceCollection
    {
        [PreserveSig] int GetCount(out uint pcDevices);
        [PreserveSig] int Item(uint nDevice, out IMMDevice ppDevice);
    }

    [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IMMDevice
    {
        [PreserveSig] int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
        [PreserveSig] int OpenPropertyStore(int stgmAccess, out IPropertyStore ppProperties);
        [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);
        [PreserveSig] int GetState(out int pdwState);
    }

    [Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IPropertyStore
    {
        [PreserveSig] int GetCount(out uint cProps);
        [PreserveSig] int GetAt(uint iProp, out PROPERTYKEY pkey);
        [PreserveSig] int GetValue(ref PROPERTYKEY key, out PROPVARIANT pv);
    }

    [Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IAudioMeterInformation
    {
        [PreserveSig] int GetPeakValue(out float pfPeak);
    }

    [Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IAudioSessionManager2
    {
        [PreserveSig] int GetAudioSessionControl(IntPtr AudioSessionGuid, uint StreamFlags, out IntPtr SessionControl);
        [PreserveSig] int GetSimpleAudioVolume(IntPtr AudioSessionGuid, uint StreamFlags, out IntPtr AudioVolume);
        [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator SessionEnum);
    }

    [Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IAudioSessionEnumerator
    {
        [PreserveSig] int GetCount(out int SessionCount);
        [PreserveSig] int GetSession(int SessionCount, out IAudioSessionControl Session);
    }

    [Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IAudioSessionControl
    {
        [PreserveSig] int GetState(out int pRetVal);
    }

    [Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IAudioSessionControl2
    {
        [PreserveSig] int GetState(out int pRetVal);
        [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
        [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
        [PreserveSig] int GetGroupingParam(out Guid pRetVal);
        [PreserveSig] int SetGroupingParam(ref Guid Override, ref Guid EventContext);
        [PreserveSig] int RegisterAudioSessionNotification(IntPtr NewNotifications);
        [PreserveSig] int UnregisterAudioSessionNotification(IntPtr NewNotifications);
        [PreserveSig] int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        [PreserveSig] int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        [PreserveSig] int GetProcessId(out uint pRetVal);
        [PreserveSig] int IsSystemSoundsSession();
        [PreserveSig] int SetDuckingPreference(bool optOut);
    }

    [Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IAudioClient
    {
        [PreserveSig] int Initialize(int ShareMode, uint StreamFlags, long hnsBufferDuration, long hnsPeriodicity, IntPtr pFormat, IntPtr AudioSessionGuid);
        [PreserveSig] int GetBufferSize(out uint pNumBufferFrames);
        [PreserveSig] int GetStreamLatency(out long phnsLatency);
        [PreserveSig] int GetCurrentPadding(out uint pNumPaddingFrames);
        [PreserveSig] int IsFormatSupported(int ShareMode, IntPtr pFormat, out IntPtr ppClosestMatch);
        [PreserveSig] int GetMixFormat(out IntPtr ppDeviceFormat);
        [PreserveSig] int GetDevicePeriod(out long phnsDefaultDevicePeriod, out long phnsMinimumDevicePeriod);
        [PreserveSig] int Start();
        [PreserveSig] int Stop();
        [PreserveSig] int Reset();
        [PreserveSig] int SetEventHandle(IntPtr eventHandle);
        [PreserveSig] int GetService(ref Guid riid, [MarshalAs(UnmanagedType.IUnknown)] out object ppv);
    }

    [Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport]
    interface IAudioCaptureClient
    {
        [PreserveSig] int GetBuffer(out IntPtr ppData, out uint pNumFramesToRead, out uint pdwFlags, out ulong pu64DevicePosition, out ulong pu64QPCPosition);
        [PreserveSig] int ReleaseBuffer(uint numFramesRead);
        [PreserveSig] int GetNextPacketSize(out uint pNumFramesInNextPacket);
    }

    [StructLayout(LayoutKind.Sequential)]
    struct PROPERTYKEY { public Guid fmtid; public uint pid; }

    [StructLayout(LayoutKind.Explicit, Size = 24)]
    struct PROPVARIANT
    {
        [FieldOffset(0)] public ushort vt;
        [FieldOffset(8)] public IntPtr ptr;
    }

    [StructLayout(LayoutKind.Sequential, Pack = 1)]
    struct WAVEFORMATEX
    {
        public ushort wFormatTag;
        public ushort nChannels;
        public uint nSamplesPerSec;
        public uint nAvgBytesPerSec;
        public ushort nBlockAlign;
        public ushort wBitsPerSample;
        public ushort cbSize;
    }

    class EndpointInfo
    {
        public string Id;
        public string Name;
        public float Peak;
        public bool IsDefault;
        public bool HasTidalSession;
        public bool TidalActive;
        public float TidalPeak;
        public IMMDevice Device;
    }

    // =========================================================================
    // Fast In-Place Radix-2 2048-pt FFT matching Web Audio AnalyserNode
    // =========================================================================
    sealed class SpectrumAnalyzer
    {
        public const int N = 2048;
        public const int Bins = N / 2;
        const float Smoothing = 0.44f;
        const float MinDb = -92.0f;
        const float MaxDb = -12.0f;
        const float InvDbRange = 1.0f / (MaxDb - MinDb);

        readonly float[] ring = new float[N];
        readonly float[] window = new float[N];
        readonly float[] re = new float[N];
        readonly float[] im = new float[N];
        readonly float[] smoothMag = new float[Bins];
        readonly int[] bitRev = new int[N];
        readonly float[] cosTable = new float[N / 2];
        readonly float[] sinTable = new float[N / 2];
        int writePos = 0;
        readonly object sync = new object();

        public SpectrumAnalyzer()
        {
            // Blackman window matching Web Audio AnalyserNode (alpha = 0.16)
            for (int i = 0; i < N; i++)
            {
                double a = 2.0 * Math.PI * i / (N - 1);
                window[i] = (float)(0.42 - 0.5 * Math.Cos(a) + 0.08 * Math.Cos(2.0 * a));
            }
            int bits = 11; // log2(2048)
            for (int i = 0; i < N; i++)
            {
                int rev = 0, v = i;
                for (int b = 0; b < bits; b++) { rev = (rev << 1) | (v & 1); v >>= 1; }
                bitRev[i] = rev;
            }
            for (int i = 0; i < N / 2; i++)
            {
                double ang = -2.0 * Math.PI * i / N;
                cosTable[i] = (float)Math.Cos(ang);
                sinTable[i] = (float)Math.Sin(ang);
            }
        }

        public void PushSamples(float[] samples, int count)
        {
            lock (sync)
            {
                int pos = writePos;
                for (int i = 0; i < count; i++)
                {
                    float v = samples[i];
                    if (float.IsNaN(v) || float.IsInfinity(v)) v = 0f;
                    ring[pos] = v;
                    pos = (pos + 1) & (N - 1);
                }
                writePos = pos;
            }
        }

        public void PushSilence(int count)
        {
            lock (sync)
            {
                int pos = writePos;
                for (int i = 0; i < count; i++)
                {
                    ring[pos] = 0f;
                    pos = (pos + 1) & (N - 1);
                }
                writePos = pos;
            }
        }

        public void Reset()
        {
            lock (sync)
            {
                Array.Clear(ring, 0, N);
                Array.Clear(smoothMag, 0, Bins);
                writePos = 0;
            }
        }

        public float ComputeFrame(byte[] outBins, int offset)
        {
            double sumSq = 0.0;
            lock (sync)
            {
                int pos = writePos;
                for (int i = 0; i < N; i++)
                {
                    float s = ring[(pos + i) & (N - 1)];
                    sumSq += (double)s * s;
                    int j = bitRev[i];
                    re[j] = s * window[i];
                    im[j] = 0f;
                }
            }

            // Iterative Cooley-Tukey Radix-2 FFT
            for (int len = 2; len <= N; len <<= 1)
            {
                int half = len >> 1;
                int step = N / len;
                for (int i = 0; i < N; i += len)
                {
                    int idx = 0;
                    for (int k = 0; k < half; k++)
                    {
                        float wr = cosTable[idx];
                        float wi = sinTable[idx];
                        idx += step;
                        int a = i + k;
                        int b = a + half;
                        float tr = re[b] * wr - im[b] * wi;
                        float ti = re[b] * wi + im[b] * wr;
                        re[b] = re[a] - tr;
                        im[b] = im[a] - ti;
                        re[a] += tr;
                        im[a] += ti;
                    }
                }
            }

            const float invN = 1.0f / N;
            for (int i = 0; i < Bins; i++)
            {
                float mag = (float)Math.Sqrt(re[i] * re[i] + im[i] * im[i]) * invN;
                float sm = Smoothing * smoothMag[i] + (1.0f - Smoothing) * mag;
                smoothMag[i] = sm;
                float db = sm > 1e-9f ? (20.0f * (float)Math.Log10(sm)) : -160.0f;
                float norm = (db - MinDb) * InvDbRange;
                if (norm < 0f) norm = 0f;
                else if (norm > 1f) norm = 1f;
                outBins[offset + i] = (byte)(norm * 255.0f + 0.5f);
            }

            float rms = (float)Math.Sqrt(sumSq / N);
            return (float.IsNaN(rms) || float.IsInfinity(rms)) ? 0f : rms;
        }
    }

    // =========================================================================
    // Minimal RFC 6455 WebSocket Client Wrapper
    // =========================================================================
    sealed class WsClient
    {
        public readonly TcpClient Tcp;
        public readonly NetworkStream Stream;
        readonly object writeLock = new object();
        public volatile bool Alive = true;

        public WsClient(TcpClient tcp, NetworkStream stream)
        {
            Tcp = tcp;
            Stream = stream;
        }

        public bool SendFrame(byte opcode, byte[] payload, int length)
        {
            if (!Alive) return false;
            try
            {
                lock (writeLock)
                {
                    if (!Alive) return false;
                    byte[] header;
                    if (length < 126)
                    {
                        header = new byte[2];
                        header[0] = (byte)(0x80 | opcode);
                        header[1] = (byte)length;
                    }
                    else
                    {
                        header = new byte[4];
                        header[0] = (byte)(0x80 | opcode);
                        header[1] = 126;
                        header[2] = (byte)((length >> 8) & 0xFF);
                        header[3] = (byte)(length & 0xFF);
                    }
                    Stream.Write(header, 0, header.Length);
                    if (length > 0) Stream.Write(payload, 0, length);
                    return true;
                }
            }
            catch
            {
                Close();
                return false;
            }
        }

        public bool SendText(string text)
        {
            byte[] data = Encoding.UTF8.GetBytes(text);
            return SendFrame(0x01, data, data.Length);
        }

        public void Close()
        {
            if (!Alive) return;
            Alive = false;
            try { Stream.Close(); } catch { }
            try { Tcp.Close(); } catch { }
        }
    }

    // =========================================================================
    // Main Program
    // =========================================================================
    static class Program
    {
        const int Port = 4791;
        const uint AUDCLNT_STREAMFLAGS_LOOPBACK = 0x00020000;
        const uint AUDCLNT_BUFFERFLAGS_SILENT = 0x00000002;
        const int AUDCLNT_E_DEVICE_INVALIDATED = unchecked((int)0x88890004);
        const int AUDCLNT_E_DEVICE_IN_USE = unchecked((int)0x8889000A);
        static readonly Guid KSDATAFORMAT_SUBTYPE_IEEE_FLOAT = new Guid("00000003-0000-0010-8000-00aa00389b71");
        static readonly Guid KSDATAFORMAT_SUBTYPE_PCM = new Guid("00000001-0000-0010-8000-00aa00389b71");
        static readonly Guid PKEY_Device_FriendlyName_Fmt = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0");

        static readonly SpectrumAnalyzer Analyzer = new SpectrumAnalyzer();
        static readonly List<WsClient> Clients = new List<WsClient>();
        static readonly object ClientsLock = new object();

        static volatile bool Running = true;
        static volatile string CurrentDeviceId = "";
        static volatile string CurrentDeviceName = "Scanning Windows audio...";
        static volatile int CurrentSampleRate = 48000;
        static volatile int CurrentChannels = 2;
        static volatile float CurrentRms = 0f;
        static volatile bool CurrentSignal = false;
        static volatile bool TidalRunning = false;
        static volatile bool TidalSessionActive = false;
        static volatile bool ExclusiveSuspected = false;
        static volatile string BridgeNote = "Ready";

        [DllImport("ole32.dll")]
        static extern int PropVariantClear(ref PROPVARIANT pvar);

        [DllImport("winmm.dll")]
        static extern uint timeBeginPeriod(uint uPeriod);

        [DllImport("winmm.dll")]
        static extern uint timeEndPeriod(uint uPeriod);

        static bool IsAllowedOrigin(string origin, bool requirePresent)
        {
            if (string.IsNullOrEmpty(origin)) return !requirePresent;
            if (origin.IndexOf('\r') >= 0 || origin.IndexOf('\n') >= 0) return false;
            string o = origin.Trim();
            if (o.Equals("null", StringComparison.OrdinalIgnoreCase)) return false;
            Uri uri;
            if (!Uri.TryCreate(o, UriKind.Absolute, out uri)) return false;
            if (uri.Scheme != "http" && uri.Scheme != "https") return false;
            if (!string.IsNullOrEmpty(uri.UserInfo) || uri.AbsolutePath != "/" || !string.IsNullOrEmpty(uri.Query) || !string.IsNullOrEmpty(uri.Fragment)) return false;
            string host = uri.Host.ToLowerInvariant();
            if (host == "127.0.0.1" || host == "localhost") return true;
            if (uri.Scheme != "https") return false;
            if (host == "yantra-nalicht.vercel.app") return true;
            // Allow single-label Vercel preview URLs for yantra-nalicht only (no sub-subdomains)
            if (host.StartsWith("yantra-nalicht-") && host.EndsWith(".vercel.app"))
            {
                string label = host.Substring(0, host.Length - ".vercel.app".Length);
                if (label.IndexOf('.') < 0) return true;
            }
            return false;
        }

        [STAThread]
        static int Main(string[] args)
        {
            bool created;
            using (var mutex = new Mutex(true, "Local\\YantraNalichtAudioBridge_v1", out created))
            {
                if (!created)
                {
                    Console.WriteLine("Yantra Nalicht Audio Bridge is already running on ws://127.0.0.1:" + Port);
                    return 0;
                }

                int port = Port;
                for (int i = 0; i < args.Length - 1; i++)
                {
                    if (args[i] == "--port") int.TryParse(args[i + 1], out port);
                }

                Console.CancelKeyPress += (s, e) => { e.Cancel = true; Running = false; };
                Console.WriteLine("Yantra Nalicht Tidal & Windows Audio Bridge");
                Console.WriteLine("Listening on ws://127.0.0.1:" + port + " (loopback only)");

                var listener = new TcpListener(IPAddress.Loopback, port);
                try
                {
                    listener.Start();
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine("Could not bind 127.0.0.1:" + port + ": " + ex.Message);
                    return 1;
                }

                timeBeginPeriod(1);
                var acceptThread = new Thread(() => AcceptLoop(listener)) { IsBackground = true };
                var broadcastThread = new Thread(BroadcastLoop) { IsBackground = true };
                acceptThread.Start();
                broadcastThread.Start();

                try
                {
                    CaptureLoop();
                }
                finally
                {
                    Running = false;
                    timeEndPeriod(1);
                    try { listener.Stop(); } catch { }
                    lock (ClientsLock)
                    {
                        foreach (var c in Clients) c.Close();
                        Clients.Clear();
                    }
                }
                return 0;
            }
        }

        static string EscapeJson(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            var sb = new StringBuilder(s.Length + 8);
            foreach (char ch in s)
            {
                switch (ch)
                {
                    case '\\': sb.Append("\\\\"); break;
                    case '"': sb.Append("\\\""); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    default:
                        if (ch >= 32) sb.Append(ch);
                        break;
                }
            }
            return sb.ToString();
        }

        static string BuildStatusJson()
        {
            float safeRms = (float.IsNaN(CurrentRms) || float.IsInfinity(CurrentRms)) ? 0f : CurrentRms;
            return string.Format(
                System.Globalization.CultureInfo.InvariantCulture,
                "{{\"type\":\"status\",\"ok\":true,\"version\":1,\"device\":\"{0}\",\"sampleRate\":{1},\"channels\":{2},\"rms\":{3:F5},\"signal\":{4},\"tidal\":{5},\"tidalActive\":{6},\"exclusive\":{7},\"note\":\"{8}\"}}",
                EscapeJson(CurrentDeviceName),
                CurrentSampleRate,
                CurrentChannels,
                safeRms,
                CurrentSignal ? "true" : "false",
                TidalRunning ? "true" : "false",
                TidalSessionActive ? "true" : "false",
                ExclusiveSuspected ? "true" : "false",
                EscapeJson(BridgeNote)
            );
        }

        static void BroadcastStatus()
        {
            string json = BuildStatusJson();
            List<WsClient> snapshot;
            lock (ClientsLock) snapshot = new List<WsClient>(Clients);
            for (int i = 0; i < snapshot.Count; i++)
            {
                if (!snapshot[i].SendText(json)) RemoveClient(snapshot[i]);
            }
        }

        static void RemoveClient(WsClient c)
        {
            c.Close();
            lock (ClientsLock) Clients.Remove(c);
        }

        static void AcceptLoop(TcpListener listener)
        {
            while (Running)
            {
                try
                {
                    var tcp = listener.AcceptTcpClient();
                    tcp.NoDelay = true;
                    var t = new Thread(() => HandleClient(tcp)) { IsBackground = true };
                    t.Start();
                }
                catch
                {
                    if (!Running) break;
                    Thread.Sleep(50);
                }
            }
        }

        static void HandleClient(TcpClient tcp)
        {
            NetworkStream stream = null;
            try
            {
                stream = tcp.GetStream();
                stream.ReadTimeout = 5000;
                var buf = new byte[4096];
                int total = 0;
                string req = "";
                int hdrEnd = -1;
                while (total < buf.Length)
                {
                    int r = stream.Read(buf, total, buf.Length - total);
                    if (r <= 0) { tcp.Close(); return; }
                    total += r;
                    req = Encoding.ASCII.GetString(buf, 0, total);
                    hdrEnd = req.IndexOf("\r\n\r\n", StringComparison.Ordinal);
                    if (hdrEnd >= 0) break;
                }
                if (hdrEnd < 0)
                {
                    byte[] bad = Encoding.ASCII.GetBytes("HTTP/1.1 431 Request Header Fields Too Large\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    stream.Write(bad, 0, bad.Length);
                    tcp.Close();
                    return;
                }

                string headOnly = req.Substring(0, hdrEnd);
                string[] lines = headOnly.Split(new[] { "\r\n" }, StringSplitOptions.None);
                if (lines.Length == 0) { tcp.Close(); return; }
                string firstLine = lines[0];
                if (!firstLine.StartsWith("GET ", StringComparison.Ordinal) &&
                    !firstLine.StartsWith("OPTIONS ", StringComparison.Ordinal))
                {
                    byte[] mna = Encoding.ASCII.GetBytes("HTTP/1.1 405 Method Not Allowed\r\nAllow: GET, OPTIONS\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    stream.Write(mna, 0, mna.Length);
                    tcp.Close();
                    return;
                }

                string wsKey = null;
                string origin = null;
                int originCount = 0;
                bool isUpgrade = false;
                for (int i = 1; i < lines.Length; i++)
                {
                    if (lines[i].Length == 0) break;
                    if (lines[i].IndexOf('\n') >= 0 || lines[i].IndexOf('\r') >= 0) { tcp.Close(); return; }
                    int colon = lines[i].IndexOf(':');
                    if (colon <= 0) continue;
                    string k = lines[i].Substring(0, colon).Trim();
                    string v = lines[i].Substring(colon + 1).Trim();
                    if (k.Equals("Sec-WebSocket-Key", StringComparison.OrdinalIgnoreCase)) wsKey = v;
                    else if (k.Equals("Origin", StringComparison.OrdinalIgnoreCase)) { origin = v; originCount++; }
                    else if (k.Equals("Upgrade", StringComparison.OrdinalIgnoreCase) &&
                             v.IndexOf("websocket", StringComparison.OrdinalIgnoreCase) >= 0) isUpgrade = true;
                }

                if (originCount > 1 || !IsAllowedOrigin(origin, isUpgrade))
                {
                    byte[] forbid = Encoding.ASCII.GetBytes("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    stream.Write(forbid, 0, forbid.Length);
                    tcp.Close();
                    return;
                }

                tcp.SendTimeout = 250;
                stream.WriteTimeout = 250;

                if (isUpgrade && !string.IsNullOrEmpty(wsKey))
                {
                    string accept;
                    using (var sha1 = SHA1.Create())
                    {
                        byte[] hash = sha1.ComputeHash(Encoding.ASCII.GetBytes(wsKey + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"));
                        accept = Convert.ToBase64String(hash);
                    }
                    string resp =
                        "HTTP/1.1 101 Switching Protocols\r\n" +
                        "Upgrade: websocket\r\n" +
                        "Connection: Upgrade\r\n" +
                        "Sec-WebSocket-Accept: " + accept + "\r\n\r\n";
                    byte[] respBytes = Encoding.ASCII.GetBytes(resp);
                    stream.Write(respBytes, 0, respBytes.Length);
                    stream.ReadTimeout = Timeout.Infinite;

                    var client = new WsClient(tcp, stream);
                    lock (ClientsLock) Clients.Add(client);
                    client.SendText(BuildStatusJson());

                    // Keep reading client control frames (Close / Ping)
                    var rbuf = new byte[256];
                    while (Running && client.Alive)
                    {
                        int b0 = stream.ReadByte();
                        if (b0 < 0) break;
                        int b1 = stream.ReadByte();
                        if (b1 < 0) break;
                        int opcode = b0 & 0x0F;
                        bool masked = (b1 & 0x80) != 0;
                        int plen = b1 & 0x7F;
                        if (plen == 126)
                        {
                            int h = stream.ReadByte(), l = stream.ReadByte();
                            if (h < 0 || l < 0) break;
                            plen = (h << 8) | l;
                        }
                        else if (plen == 127) break;
                        byte[] mask = new byte[4];
                        if (masked)
                        {
                            if (!ReadExact(stream, mask, 4)) break;
                        }
                        if (plen > 0)
                        {
                            if (plen > rbuf.Length) rbuf = new byte[Math.Min(plen, 4096)];
                            int rem = plen;
                            while (rem > 0)
                            {
                                int chunk = Math.Min(rem, rbuf.Length);
                                if (!ReadExact(stream, rbuf, chunk)) { rem = -1; break; }
                                if (masked)
                                {
                                    for (int j = 0; j < chunk; j++) rbuf[j] ^= mask[(plen - rem + j) & 3];
                                }
                                rem -= chunk;
                            }
                            if (rem < 0) break;
                        }
                        if (opcode == 0x08) break; // Close
                        if (opcode == 0x09) client.SendFrame(0x0A, rbuf, Math.Min(plen, 125)); // Pong
                    }
                    RemoveClient(client);
                    return;
                }

                // Plain HTTP /status or OPTIONS preflight (scoped strictly to allowed origins)
                string allowOrigin = !string.IsNullOrEmpty(origin) ? origin : "https://yantra-nalicht.vercel.app";
                string cors =
                    "Access-Control-Allow-Origin: " + allowOrigin + "\r\n" +
                    "Vary: Origin\r\n" +
                    "Access-Control-Allow-Private-Network: true\r\n" +
                    "Access-Control-Allow-Methods: GET, OPTIONS\r\n" +
                    "Access-Control-Allow-Headers: *\r\n" +
                    "Cache-Control: no-store\r\n" +
                    "Connection: close\r\n";

                if (firstLine.StartsWith("OPTIONS ", StringComparison.OrdinalIgnoreCase))
                {
                    byte[] opt = Encoding.ASCII.GetBytes("HTTP/1.1 204 No Content\r\n" + cors + "\r\n");
                    stream.Write(opt, 0, opt.Length);
                }
                else
                {
                    string body = BuildStatusJson();
                    byte[] bodyBytes = Encoding.UTF8.GetBytes(body);
                    string hdr = "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: "
                        + bodyBytes.Length + "\r\n" + cors + "\r\n";
                    byte[] hdrBytes = Encoding.ASCII.GetBytes(hdr);
                    stream.Write(hdrBytes, 0, hdrBytes.Length);
                    stream.Write(bodyBytes, 0, bodyBytes.Length);
                }
                tcp.Close();
            }
            catch
            {
                try { tcp.Close(); } catch { }
            }
        }

        static bool ReadExact(NetworkStream s, byte[] buf, int len)
        {
            int off = 0;
            while (off < len)
            {
                int r = s.Read(buf, off, len - off);
                if (r <= 0) return false;
                off += r;
            }
            return true;
        }

        // Broadcast 60fps binary FFT+RMS frames + 1Hz status updates
        static void BroadcastLoop()
        {
            const int HeaderBytes = 16;
            byte[] packet = new byte[HeaderBytes + SpectrumAnalyzer.Bins];
            packet[0] = (byte)'Y';
            packet[1] = (byte)'N';
            packet[2] = (byte)'A';
            packet[3] = (byte)'1';

            var sw = Stopwatch.StartNew();
            long lastStatusMs = 0;
            while (Running)
            {
                long t0 = sw.ElapsedMilliseconds;
                float rms = Analyzer.ComputeFrame(packet, HeaderBytes);
                CurrentRms = rms;
                CurrentSignal = rms > 0.00025f;

                int sr = CurrentSampleRate;
                packet[4] = (byte)(sr & 0xFF);
                packet[5] = (byte)((sr >> 8) & 0xFF);
                packet[6] = (byte)((sr >> 16) & 0xFF);
                packet[7] = (byte)((sr >> 24) & 0xFF);

                byte[] rmsBytes = BitConverter.GetBytes(rms);
                Buffer.BlockCopy(rmsBytes, 0, packet, 8, 4);

                uint flags = (CurrentSignal ? 1u : 0u)
                    | (TidalRunning ? 2u : 0u)
                    | (ExclusiveSuspected ? 4u : 0u)
                    | (TidalSessionActive ? 8u : 0u);
                packet[12] = (byte)(flags & 0xFF);
                packet[13] = (byte)((flags >> 8) & 0xFF);
                packet[14] = (byte)((flags >> 16) & 0xFF);
                packet[15] = (byte)((flags >> 24) & 0xFF);

                List<WsClient> snapshot;
                lock (ClientsLock) snapshot = Clients.Count > 0 ? new List<WsClient>(Clients) : null;
                if (snapshot != null)
                {
                    bool sendStatus = (t0 - lastStatusMs) >= 1000;
                    if (sendStatus) lastStatusMs = t0;
                    string statusJson = sendStatus ? BuildStatusJson() : null;
                    for (int i = 0; i < snapshot.Count; i++)
                    {
                        var c = snapshot[i];
                        if (!c.SendFrame(0x02, packet, packet.Length))
                        {
                            RemoveClient(c);
                            continue;
                        }
                        if (statusJson != null && !c.SendText(statusJson)) RemoveClient(c);
                    }
                }

                long elapsed = sw.ElapsedMilliseconds - t0;
                int sleep = 16 - (int)elapsed;
                if (sleep > 1) Thread.Sleep(sleep);
            }
        }

        // =====================================================================
        // WASAPI Multi-Device Loopback Engine
        // =====================================================================
        static string GetDeviceName(IMMDevice dev)
        {
            IPropertyStore ps = null;
            try
            {
                if (dev.OpenPropertyStore(0, out ps) != 0 || ps == null) return "Windows Audio";
                var key = new PROPERTYKEY { fmtid = PKEY_Device_FriendlyName_Fmt, pid = 14 };
                PROPVARIANT pv;
                if (ps.GetValue(ref key, out pv) == 0)
                {
                    try
                    {
                        return pv.vt == 31 && pv.ptr != IntPtr.Zero
                            ? Marshal.PtrToStringUni(pv.ptr)
                            : "Windows Audio";
                    }
                    finally
                    {
                        PropVariantClear(ref pv);
                    }
                }
            }
            catch { }
            finally
            {
                if (ps != null) Marshal.ReleaseComObject(ps);
            }
            return "Windows Audio";
        }

        static bool IsTidalProcessRunning(out bool windowPlayingHint)
        {
            windowPlayingHint = false;
            try
            {
                bool found = false;
                foreach (var p in Process.GetProcesses())
                {
                    try
                    {
                        string n = p.ProcessName;
                        if (n.Equals("TIDAL", StringComparison.OrdinalIgnoreCase) ||
                            n.Equals("TIDALPlayer", StringComparison.OrdinalIgnoreCase))
                        {
                            found = true;
                            string title = p.MainWindowTitle;
                            // Tidal changes its window title from "TIDAL" to "Track - Artist" while playing
                            if (!string.IsNullOrEmpty(title) &&
                                !title.Equals("TIDAL", StringComparison.OrdinalIgnoreCase) &&
                                title.Contains(" - "))
                            {
                                windowPlayingHint = true;
                            }
                        }
                    }
                    catch { }
                    finally { p.Dispose(); }
                }
                return found;
            }
            catch { return false; }
        }

        static List<EndpointInfo> ScanRenderEndpoints(IMMDeviceEnumerator enumerator)
        {
            var list = new List<EndpointInfo>();
            string defId = "";
            IMMDevice defDev = null;
            try
            {
                if (enumerator.GetDefaultAudioEndpoint(0, 0, out defDev) == 0 && defDev != null)
                {
                    defDev.GetId(out defId);
                }
            }
            catch { }
            finally { if (defDev != null) Marshal.ReleaseComObject(defDev); }

            IMMDeviceCollection col = null;
            try
            {
                if (enumerator.EnumAudioEndpoints(0, 1, out col) != 0 || col == null) return list;
                uint count;
                if (col.GetCount(out count) != 0) return list;
                Guid meterGuid = typeof(IAudioMeterInformation).GUID;
                Guid mgrGuid = typeof(IAudioSessionManager2).GUID;
                for (uint i = 0; i < count; i++)
                {
                    IMMDevice dev = null;
                    bool added = false;
                    try
                    {
                        if (col.Item(i, out dev) != 0 || dev == null) continue;
                        string id = "";
                        if (dev.GetId(out id) != 0) id = "";
                        var info = new EndpointInfo
                        {
                            Id = id,
                            Name = GetDeviceName(dev),
                            IsDefault = (id == defId),
                            Device = dev,
                        };
                        try
                        {
                            object mo;
                            if (dev.Activate(ref meterGuid, 23, IntPtr.Zero, out mo) == 0 && mo != null)
                            {
                                try
                                {
                                    float pk;
                                    if (((IAudioMeterInformation)mo).GetPeakValue(out pk) == 0) info.Peak = pk;
                                }
                                finally { Marshal.ReleaseComObject(mo); }
                            }
                        }
                        catch { }

                        try
                        {
                            object sm;
                            if (dev.Activate(ref mgrGuid, 23, IntPtr.Zero, out sm) == 0 && sm != null)
                            {
                                IAudioSessionEnumerator se = null;
                                try
                                {
                                    if (((IAudioSessionManager2)sm).GetSessionEnumerator(out se) == 0 && se != null)
                                    {
                                        int sc;
                                        if (se.GetCount(out sc) == 0)
                                        {
                                            for (int s = 0; s < sc; s++)
                                            {
                                                IAudioSessionControl ctrl = null;
                                                try
                                                {
                                                    if (se.GetSession(s, out ctrl) == 0 && ctrl != null)
                                                    {
                                                        var c2 = (IAudioSessionControl2)ctrl;
                                                        uint pid;
                                                        if (c2.GetProcessId(out pid) == 0 && pid != 0)
                                                        {
                                                            string pname = "";
                                                            try
                                                            {
                                                                using (var proc = Process.GetProcessById((int)pid)) pname = proc.ProcessName;
                                                            }
                                                            catch { }
                                                            if (pname.Equals("TIDALPlayer", StringComparison.OrdinalIgnoreCase) ||
                                                                pname.Equals("TIDAL", StringComparison.OrdinalIgnoreCase))
                                                            {
                                                                info.HasTidalSession = true;
                                                                int st;
                                                                if (c2.GetState(out st) == 0 && st == 1) info.TidalActive = true;
                                                                try
                                                                {
                                                                    float sp;
                                                                    if (((IAudioMeterInformation)ctrl).GetPeakValue(out sp) == 0 && sp > info.TidalPeak) info.TidalPeak = sp;
                                                                }
                                                                catch { }
                                                            }
                                                        }
                                                    }
                                                }
                                                catch { }
                                                finally { if (ctrl != null) Marshal.ReleaseComObject(ctrl); }
                                            }
                                        }
                                    }
                                }
                                finally
                                {
                                    if (se != null) Marshal.ReleaseComObject(se);
                                    Marshal.ReleaseComObject(sm);
                                }
                            }
                        }
                        catch { }
                        list.Add(info);
                        added = true;
                    }
                    catch { }
                    finally
                    {
                        if (!added && dev != null)
                        {
                            try { Marshal.ReleaseComObject(dev); } catch { }
                        }
                    }
                }
            }
            catch
            {
                ReleaseAllExcept(list, null);
                list.Clear();
            }
            finally
            {
                if (col != null) Marshal.ReleaseComObject(col);
            }
            return list;
        }

        static EndpointInfo PickBestEndpoint(List<EndpointInfo> list, string preferId)
        {
            if (list.Count == 0) return null;
            EndpointInfo best = null;
            double bestScore = -1e9;
            foreach (var e in list)
            {
                double score = 0;
                if (e.TidalPeak > 0.0005f) score += 1000 + e.TidalPeak * 100;
                else if (e.TidalActive) score += 700;
                if (e.Peak > 0.0005f) score += 500 + e.Peak * 100;
                if (e.HasTidalSession) score += 200;
                if (e.IsDefault) score += 80;
                if (!string.IsNullOrEmpty(preferId) && e.Id == preferId) score += 40; // hysteresis
                if (score > bestScore) { bestScore = score; best = e; }
            }
            return best;
        }

        static void ReleaseAllExcept(List<EndpointInfo> list, EndpointInfo keep)
        {
            foreach (var e in list)
            {
                if (e != keep && e.Device != null)
                {
                    try { Marshal.ReleaseComObject(e.Device); } catch { }
                    e.Device = null;
                }
            }
        }

        static void CaptureLoop()
        {
            var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorCom());
            float[] monoScratch = new float[8192];
            byte[] rawScratch = new byte[65536];

            try
            {
                while (Running)
                {
                    bool tidalWindowPlaying;
                    TidalRunning = IsTidalProcessRunning(out tidalWindowPlaying);
                    List<EndpointInfo> endpoints = null;
                    EndpointInfo chosen = null;
                    try
                    {
                        endpoints = ScanRenderEndpoints(enumerator);
                        chosen = PickBestEndpoint(endpoints, CurrentDeviceId);
                        ReleaseAllExcept(endpoints, chosen);
                    }
                    catch
                    {
                        if (endpoints != null) ReleaseAllExcept(endpoints, null);
                        Thread.Sleep(1500);
                        continue;
                    }

                if (chosen == null || chosen.Device == null)
                {
                    CurrentDeviceName = "No active Windows audio output found";
                    BridgeNote = "Waiting for an active Windows speaker or audio interface.";
                    Analyzer.Reset();
                    Thread.Sleep(1500);
                    continue;
                }

                IMMDevice device = chosen.Device;
                CurrentDeviceId = chosen.Id;
                CurrentDeviceName = chosen.Name;
                TidalSessionActive = chosen.TidalActive || chosen.HasTidalSession;

                IAudioClient audioClient = null;
                IAudioCaptureClient captureClient = null;
                IntPtr pFmt = IntPtr.Zero;

                try
                {
                    Guid clientGuid = typeof(IAudioClient).GUID;
                    object objClient;
                    int hr = device.Activate(ref clientGuid, 23, IntPtr.Zero, out objClient);
                    if (hr != 0 || objClient == null)
                    {
                        BridgeNote = "Could not open " + chosen.Name;
                        Thread.Sleep(1500);
                        continue;
                    }
                    audioClient = (IAudioClient)objClient;

                    hr = audioClient.GetMixFormat(out pFmt);
                    if (hr != 0 || pFmt == IntPtr.Zero)
                    {
                        BridgeNote = "Could not read mix format for " + chosen.Name;
                        Thread.Sleep(1500);
                        continue;
                    }

                    var wfx = Marshal.PtrToStructure<WAVEFORMATEX>(pFmt);
                    bool isFloat = (wfx.wFormatTag == 3);
                    if (wfx.wFormatTag == 0xFFFE && wfx.cbSize >= 22)
                    {
                        byte[] gb = new byte[16];
                        Marshal.Copy(IntPtr.Add(pFmt, 24), gb, 0, 16);
                        var sub = new Guid(gb);
                        if (sub == KSDATAFORMAT_SUBTYPE_IEEE_FLOAT) isFloat = true;
                        else if (sub == KSDATAFORMAT_SUBTYPE_PCM) isFloat = false;
                    }

                    int channels = Math.Max(1, (int)wfx.nChannels);
                    int bits = Math.Max(8, (int)wfx.wBitsPerSample);
                    int blockAlign = Math.Max(1, (int)wfx.nBlockAlign);
                    CurrentSampleRate = (int)wfx.nSamplesPerSec;
                    CurrentChannels = channels;

                    hr = audioClient.Initialize(0, AUDCLNT_STREAMFLAGS_LOOPBACK, 1000000, 0, pFmt, IntPtr.Zero);
                    if (hr == AUDCLNT_E_DEVICE_IN_USE)
                    {
                        ExclusiveSuspected = true;
                        BridgeNote = "Exclusive Mode is locking " + chosen.Name + ". Turn Exclusive Mode off in Tidal Sound Output.";
                        Console.WriteLine("[EXCLUSIVE] " + BridgeNote);
                        Analyzer.Reset();
                        BroadcastStatus();
                        Thread.Sleep(2000);
                        continue;
                    }
                    if (hr != 0)
                    {
                        BridgeNote = "Loopback init failed (0x" + hr.ToString("X8") + ") on " + chosen.Name;
                        Thread.Sleep(1500);
                        continue;
                    }

                    Guid capGuid = typeof(IAudioCaptureClient).GUID;
                    object objCap;
                    hr = audioClient.GetService(ref capGuid, out objCap);
                    if (hr != 0 || objCap == null)
                    {
                        BridgeNote = "Capture client unavailable on " + chosen.Name;
                        Thread.Sleep(1500);
                        continue;
                    }
                    captureClient = (IAudioCaptureClient)objCap;

                    hr = audioClient.Start();
                    if (hr != 0)
                    {
                        BridgeNote = "Could not start loopback on " + chosen.Name;
                        Thread.Sleep(1500);
                        continue;
                    }

                    ExclusiveSuspected = false;
                    BridgeNote = "Listening on " + chosen.Name + " (" + CurrentSampleRate + " Hz, " + channels + "ch)";
                    Console.WriteLine("[CAPTURE] " + BridgeNote);
                    BroadcastStatus();

                    var sw = Stopwatch.StartNew();
                    long lastPacketMs = 0;
                    long lastRescanMs = 0;
                    long silentSinceMs = 0;

                    while (Running)
                    {
                        uint nextLen;
                        int hrNext = captureClient.GetNextPacketSize(out nextLen);
                        if (hrNext == AUDCLNT_E_DEVICE_INVALIDATED || hrNext == AUDCLNT_E_DEVICE_IN_USE)
                        {
                            if (hrNext == AUDCLNT_E_DEVICE_IN_USE) ExclusiveSuspected = true;
                            break;
                        }
                        if (hrNext != 0) break;

                        bool gotData = false;
                        while (nextLen > 0 && Running)
                        {
                            IntPtr pData;
                            uint numFrames, flags;
                            ulong devPos, qpcPos;
                            int hrBuf = captureClient.GetBuffer(out pData, out numFrames, out flags, out devPos, out qpcPos);
                            if (hrBuf == AUDCLNT_E_DEVICE_INVALIDATED || hrBuf == AUDCLNT_E_DEVICE_IN_USE)
                            {
                                if (hrBuf == AUDCLNT_E_DEVICE_IN_USE) ExclusiveSuspected = true;
                                nextLen = 0;
                                gotData = false;
                                break;
                            }
                            if (hrBuf != 0) break;

                            try
                            {
                                int nf = (int)numFrames;
                                if (nf > 0)
                                {
                                    gotData = true;
                                    if ((flags & AUDCLNT_BUFFERFLAGS_SILENT) != 0 || pData == IntPtr.Zero)
                                    {
                                        Analyzer.PushSilence(nf);
                                    }
                                    else
                                    {
                                        int bytesNeeded = nf * blockAlign;
                                        if (rawScratch.Length < bytesNeeded) rawScratch = new byte[bytesNeeded];
                                        if (monoScratch.Length < nf) monoScratch = new float[nf];
                                        Marshal.Copy(pData, rawScratch, 0, bytesNeeded);

                                        float invCh = 1.0f / channels;
                                        if (isFloat && bits == 32)
                                        {
                                            for (int f = 0; f < nf; f++)
                                            {
                                                float sum = 0f;
                                                int fOff = f * blockAlign;
                                                for (int ch = 0; ch < channels; ch++)
                                                {
                                                    sum += BitConverter.ToSingle(rawScratch, fOff + ch * 4);
                                                }
                                                monoScratch[f] = sum * invCh;
                                            }
                                        }
                                        else if (!isFloat && bits == 16)
                                        {
                                            const float scale16 = 1.0f / 32768.0f;
                                            for (int f = 0; f < nf; f++)
                                            {
                                                float sum = 0f;
                                                int fOff = f * blockAlign;
                                                for (int ch = 0; ch < channels; ch++)
                                                {
                                                    sum += BitConverter.ToInt16(rawScratch, fOff + ch * 2) * scale16;
                                                }
                                                monoScratch[f] = sum * invCh;
                                            }
                                        }
                                        else if (!isFloat && bits == 24)
                                        {
                                            const float scale24 = 1.0f / 8388608.0f;
                                            for (int f = 0; f < nf; f++)
                                            {
                                                float sum = 0f;
                                                int fOff = f * blockAlign;
                                                for (int ch = 0; ch < channels; ch++)
                                                {
                                                    int o = fOff + ch * 3;
                                                    int v = rawScratch[o] | (rawScratch[o + 1] << 8) | ((sbyte)rawScratch[o + 2] << 16);
                                                    sum += v * scale24;
                                                }
                                                monoScratch[f] = sum * invCh;
                                            }
                                        }
                                        else if (!isFloat && bits == 32)
                                        {
                                            const float scale32 = 1.0f / 2147483648.0f;
                                            for (int f = 0; f < nf; f++)
                                            {
                                                float sum = 0f;
                                                int fOff = f * blockAlign;
                                                for (int ch = 0; ch < channels; ch++)
                                                {
                                                    sum += BitConverter.ToInt32(rawScratch, fOff + ch * 4) * scale32;
                                                }
                                                monoScratch[f] = sum * invCh;
                                            }
                                        }
                                        Analyzer.PushSamples(monoScratch, nf);
                                    }
                                }
                            }
                            finally
                            {
                                captureClient.ReleaseBuffer(numFrames);
                            }

                            if (captureClient.GetNextPacketSize(out nextLen) != 0) break;
                        }

                        long now = sw.ElapsedMilliseconds;
                        if (gotData)
                        {
                            lastPacketMs = now;
                            if (CurrentSignal) silentSinceMs = now;
                        }
                        else
                        {
                            // WASAPI loopback stops emitting packets during silence: feed silence so spectrum settles cleanly
                            if (now - lastPacketMs > 60)
                            {
                                Analyzer.PushSilence(Math.Max(256, CurrentSampleRate / 60));
                            }
                            Thread.Sleep(8);
                        }

                        // Periodically check if another device became active or Tidal is locked in Exclusive Mode
                        if (now - lastRescanMs >= 1600)
                        {
                            lastRescanMs = now;
                            bool winPlaying;
                            TidalRunning = IsTidalProcessRunning(out winPlaying);
                            var scan = ScanRenderEndpoints(enumerator);
                            bool switchDevice = false;
                            string switchName = "";
                            try
                            {
                                var best = PickBestEndpoint(scan, CurrentDeviceId);
                                switchDevice = best != null && best.Id != CurrentDeviceId &&
                                    (best.Peak > 0.0008f || best.TidalPeak > 0.0005f || (best.IsDefault && !CurrentSignal));
                                if (best != null) switchName = best.Name;
                                bool tidalActiveNow = false;
                                foreach (var e in scan)
                                {
                                    if (e.Id == CurrentDeviceId && e.TidalActive) tidalActiveNow = true;
                                }
                                TidalSessionActive = tidalActiveNow;

                                // Only flag Exclusive Mode when Tidal has an active WASAPI session or AUDCLNT_E_DEVICE_IN_USE,
                                // avoiding false alarms when Tidal is merely paused with its last track title still shown.
                                bool silentLong = !CurrentSignal && (now - silentSinceMs > 3000);
                                bool suspectExcl = silentLong && TidalSessionActive;
                                if (suspectExcl != ExclusiveSuspected)
                                {
                                    ExclusiveSuspected = suspectExcl;
                                    BridgeNote = suspectExcl
                                        ? "Tidal seems to be playing, but Windows hears silence. Turn off Exclusive Mode in Tidal's sound settings."
                                        : "Listening on " + CurrentDeviceName + " (" + CurrentSampleRate + " Hz, " + channels + "ch)";
                                    BroadcastStatus();
                                }
                            }
                            finally
                            {
                                ReleaseAllExcept(scan, null);
                            }
                            if (switchDevice)
                            {
                                Console.WriteLine("[SWITCH] Moving capture to " + switchName);
                                break;
                            }
                        }
                    }
                }
                catch (Exception ex)
                {
                    BridgeNote = "Audio capture reset: " + ex.Message;
                    Console.Error.WriteLine("[WARN] " + BridgeNote);
                    Thread.Sleep(1000);
                }
                finally
                {
                    if (audioClient != null)
                    {
                        try { audioClient.Stop(); } catch { }
                    }
                    if (pFmt != IntPtr.Zero) Marshal.FreeCoTaskMem(pFmt);
                    if (captureClient != null) try { Marshal.ReleaseComObject(captureClient); } catch { }
                    if (audioClient != null) try { Marshal.ReleaseComObject(audioClient); } catch { }
                    if (device != null) try { Marshal.ReleaseComObject(device); } catch { }
                }
            }
            }
            finally
            {
                try { Marshal.ReleaseComObject(enumerator); } catch { }
            }
        }
    }
}
