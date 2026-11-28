import React, { useEffect, useRef, useState } from "react";

const modes = ["Galaxy", "Spectrum", "Wave"];

function Visualizer({ analyser, playing, mode, sensitivity, color }) {
  const canvasRef = useRef(null);
  const frameRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let raf;
    let tick = 0;
    let data = new Uint8Array(analyser?.frequencyBinCount || 128);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);
      const gradient = ctx.createRadialGradient(w * .5, h * .48, 5, w * .5, h * .5, Math.max(w, h) * .72);
      gradient.addColorStop(0, "#17132c");
      gradient.addColorStop(.55, "#0b0b19");
      gradient.addColorStop(1, "#070710");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);

      if (analyser && playing) {
        data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
      } else {
        data = data.map((v, i) => Math.max(0, v * .92 + (Math.sin(tick * .025 + i * .23) + 1) * 1.6));
      }

      const average = data.reduce((a, b) => a + b, 0) / data.length;
      const energy = Math.min(1, average / 115 * sensitivity);

      if (mode === "Spectrum") {
        const bars = 72;
        const gap = 4;
        const bw = (w * .76) / bars;
        for (let i = 0; i < bars; i++) {
          const value = data[Math.floor(i / bars * data.length)] / 255;
          const height = Math.max(3, value * h * .58 * sensitivity);
          const x = (w - (bars * bw)) / 2 + i * bw;
          const g = ctx.createLinearGradient(0, h / 2 - height, 0, h / 2 + height);
          g.addColorStop(0, "#a78bfa");
          g.addColorStop(1, color);
          ctx.fillStyle = g;
          ctx.shadowBlur = 16;
          ctx.shadowColor = color;
          ctx.beginPath();
          ctx.roundRect(x, h / 2 - height, Math.max(2, bw - gap), height * 2, 5);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      } else if (mode === "Wave") {
        for (let layer = 0; layer < 4; layer++) {
          ctx.beginPath();
          for (let x = 0; x <= w; x += 3) {
            const index = Math.floor((x / w) * (data.length - 1));
            const amp = (data[index] / 255) * 65 * sensitivity + 8;
            const y = h / 2 + Math.sin(x * (.008 + layer * .001) + tick * (.025 + layer * .006)) * amp * (1 + layer * .22);
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = [color, "#a78bfa", "#67e8f9", "#c4b5fd"][layer];
          ctx.globalAlpha = .8 - layer * .13;
          ctx.lineWidth = 2.4 - layer * .3;
          ctx.shadowBlur = 18;
          ctx.shadowColor = color;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      } else {
        const cx = w / 2, cy = h / 2;
        const base = Math.min(w, h) * .16;
        const points = 150;
        for (let i = 0; i < points; i++) {
          const angle = i / points * Math.PI * 2 + tick * .0018;
          const amp = data[Math.floor(i / points * data.length)] / 255;
          const radius = base + amp * 95 * sensitivity + Math.sin(tick * .015 + i) * 3;
          const x = cx + Math.cos(angle) * radius;
          const y = cy + Math.sin(angle) * radius;
          const size = 1.2 + amp * 3.2;
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fillStyle = i % 3 === 0 ? "#67e8f9" : (i % 2 ? color : "#c4b5fd");
          ctx.globalAlpha = .55 + amp * .45;
          ctx.shadowBlur = 12;
          ctx.shadowColor = color;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(cx, cy, base * (.6 + energy * .25), 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.globalAlpha = .65;
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 24;
        ctx.shadowColor = color;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      }

      // Ambient floating stars
      for (let i = 0; i < 48; i++) {
        const x = (i * 197.3) % w;
        const y = (i * 97.7) % h;
        const alpha = .15 + (Math.sin(tick * .018 + i) + 1) * .17;
        ctx.fillStyle = `rgba(220,220,255,${alpha})`;
        ctx.fillRect(x, y, 1.5, 1.5);
      }

      tick++;
      frameRef.current = tick;
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [analyser, playing, mode, sensitivity, color]);

  return <canvas ref={canvasRef} className="visual-canvas" aria-label={`${mode} audio visualization`} />;
}

export default function App() {
  const [fileName, setFileName] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [playing, setPlaying] = useState(false);
  const [mode, setMode] = useState("Galaxy");
  const [sensitivity, setSensitivity] = useState(1.35);
  const [color, setColor] = useState("#8b5cf6");
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [error, setError] = useState("");
  const audioRef = useRef(null);
  const contextRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);
  const fileInputRef = useRef(null);

  const connectAudio = async () => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      setError("Your browser does not support the Web Audio API.");
      return;
    }
    if (!contextRef.current) {
      const context = new AudioContextClass();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = .82;
      const source = context.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(context.destination);
      contextRef.current = context;
      analyserRef.current = analyser;
      sourceRef.current = source;
    }
    if (contextRef.current.state === "suspended") await contextRef.current.resume();
    return true;
  };

  const togglePlay = async () => {
    if (!audioUrl) {
      fileInputRef.current?.click();
      return;
    }
    try {
      if (playing) {
        audioRef.current.pause();
        setPlaying(false);
      } else {
        const connected = await connectAudio();
        if (connected) {
          await audioRef.current.play();
          setPlaying(true);
          setError("");
        }
      }
    } catch {
      setError("Couldn't play this file. Try another audio format, such as MP3 or WAV.");
    }
  };

  const loadFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      setError("Please choose an audio file.");
      return;
    }
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setFileName(file.name);
    setPlaying(false);
    setCurrent(0);
    setError("");
    setTimeout(() => {
      if (audioRef.current) audioRef.current.load();
    }, 0);
  };

  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds)) return "0:00";
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const update = () => setCurrent(audio.currentTime || 0);
    const loaded = () => setDuration(audio.duration || 0);
    audio.addEventListener("timeupdate", update);
    audio.addEventListener("loadedmetadata", loaded);
    audio.addEventListener("ended", () => setPlaying(false));
    return () => {
      audio.removeEventListener("timeupdate", update);
      audio.removeEventListener("loadedmetadata", loaded);
    };
  }, [audioUrl]);

  useEffect(() => () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    contextRef.current?.close();
  }, [audioUrl]);

  const seek = (e) => {
    const value = Number(e.target.value);
    if (audioRef.current && duration) {
      audioRef.current.currentTime = value;
      setCurrent(value);
    }
  };

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <header className="topbar">
        <a className="brand" href="#" aria-label="Aether home"><span className="brand-mark">✳</span>AETHER<span className="brand-dot">.</span></a>
        <div className="top-note"><span className="live-dot" /> AUDIO VISUAL EXPERIENCE</div>
        <button className="icon-button" onClick={() => document.documentElement.requestFullscreen?.()} title="Fullscreen">⛶</button>
      </header>

      <section className="intro">
        <div className="eyebrow">SOUND / LIGHT / MOTION</div>
        <h1>Feel the <span>frequency.</span></h1>
        <p>Turn your sound into something you can see.</p>
      </section>

      <section className="visual-card">
        <div className="visual-topline">
          <div><span className="tiny-orb" /> VISUALIZER <span className="muted">/ {mode.toUpperCase()}</span></div>
          <div className="visual-status">{playing ? "● LIVE" : "◌ STANDBY"}</div>
        </div>
        <Visualizer analyser={analyserRef.current} playing={playing} mode={mode} sensitivity={sensitivity} color={color} />
        <div className="visual-caption"><span> AETHER ENGINE 01</span><span>REACTIVE VISUALS</span></div>
      </section>

      <section className="control-grid">
        <div className="panel player-panel">
          <div className="panel-heading"><span>01 / NOW PLAYING</span><span className="panel-icon">♫</span></div>
          <div className="track-row">
            <div className="cover-art"><span>✳</span></div>
            <div className="track-info">
              <strong>{fileName || "No track selected"}</strong>
              <span>{fileName ? "LOCAL AUDIO FILE" : "UPLOAD A TRACK TO BEGIN"}</span>
            </div>
            <button className="upload-button" onClick={() => fileInputRef.current?.click()}>＋ Upload</button>
          </div>
          <input ref={fileInputRef} className="hidden-input" type="file" accept="audio/*" onChange={(e) => loadFile(e.target.files?.[0])} />
          <audio ref={audioRef} src={audioUrl || undefined} preload="metadata" />
          <div className="progress-wrap">
            <input aria-label="Track position" type="range" min="0" max={duration || 100} step=".1" value={Math.min(current, duration || 100)} onChange={seek} style={{"--progress": `${duration ? current / duration * 100 : 0}%`}} />
            <div className="time-row"><span>{formatTime(current)}</span><span>{formatTime(duration)}</span></div>
          </div>
          <div className="player-actions">
            <span className="subtle-label">LOCAL PLAYER</span>
            <button className="play-button" onClick={togglePlay} aria-label={playing ? "Pause" : "Play"}>{playing ? "Ⅱ" : "▶"}</button>
            <span className="subtle-label">{playing ? "PLAYING" : "READY"}</span>
          </div>
          {error && <p className="error-message">{error}</p>}
        </div>

        <div className="panel modes-panel">
          <div className="panel-heading"><span>02 / VISUAL MODES</span><span className="panel-icon">◈</span></div>
          <div className="mode-list">
            {modes.map((item, index) => (
              <button key={item} className={`mode-option ${mode === item ? "selected" : ""}`} onClick={() => setMode(item)}>
                <span className="mode-number">0{index + 1}</span><span>{item}</span><span className="mode-arrow">↗</span>
              </button>
            ))}
          </div>
          <div className="settings-row">
            <label htmlFor="sensitivity">SENSITIVITY <b>{sensitivity.toFixed(1)}×</b></label>
            <input id="sensitivity" type="range" min=".5" max="2.5" step=".1" value={sensitivity} onChange={(e) => setSensitivity(Number(e.target.value))} />
          </div>
          <div className="color-row"><span>ACCENT COLOR</span><div className="swatches">
            {["#8b5cf6", "#22d3ee", "#f472b6", "#a3e635"].map(c => <button key={c} className={`swatch ${color === c ? "active" : ""}`} style={{background:c}} onClick={() => setColor(c)} aria-label={`Set accent color ${c}`} />)}
          </div></div>
        </div>
      </section>

      <footer><span>DESIGNED TO MAKE SOUND VISIBLE.</span><span> AETHER © 2026</span></footer>
    </main>
  );
}