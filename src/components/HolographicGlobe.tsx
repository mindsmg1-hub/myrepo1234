import React, { useEffect, useRef, useState } from 'react';
import { Globe, Pause, Play, RotateCcw } from 'lucide-react';

export interface GlobeNode {
  id: string;
  label: string;
  kind: 'centre' | 'campaign' | 'organisation' | 'report';
  city: string;
  country: string;
  lat: number;
  lng: number;
  meta: string;
}

interface HolographicGlobeProps {
  nodes: GlobeNode[];
  onSelectNode?: (node: GlobeNode) => void;
  compact?: boolean;
}

export const HolographicGlobe: React.FC<HolographicGlobeProps> = ({
  nodes,
  onSelectNode,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rotation, setRotation] = useState({ lon: 78, lat: 18 });
  const [autoRotate, setAutoRotate] = useState(true);
  const [selectedNode, setSelectedNode] = useState<GlobeNode | null>(nodes[0] || null);
  const [filterCountry, setFilterCountry] = useState<string>('all');
  const draggingRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const filteredNodes = nodes.filter((n) =>
    filterCountry === 'all' ? true : n.country.toLowerCase() === filterCountry.toLowerCase()
  );

  useEffect(() => {
    if (!autoRotate) return;
    const timer = window.setInterval(() => {
      setRotation((prev) => ({ ...prev, lon: (prev.lon + 0.35) % 360 }));
    }, 40);
    return () => window.clearInterval(timer);
  }, [autoRotate]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = compact ? 320 : 420;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const radius = size * 0.39;
    const lonRad = (rotation.lon * Math.PI) / 180;
    const latRad = (rotation.lat * Math.PI) / 180;

    ctx.clearRect(0, 0, size, size);

    // Outer ambient holographic ring
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius * 1.25);
    grad.addColorStop(0, 'rgba(0, 245, 255, 0.14)');
    grad.addColorStop(0.7, 'rgba(139, 92, 246, 0.06)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Sphere shell
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Project 3D lat/lng to 2D orthographic
    const project = (latDeg: number, lngDeg: number) => {
      const phi = (latDeg * Math.PI) / 180;
      const lam = (lngDeg * Math.PI) / 180 - lonRad;
      const x = Math.cos(phi) * Math.sin(lam);
      const y =
        Math.cos(latRad) * Math.sin(phi) -
        Math.sin(latRad) * Math.cos(phi) * Math.cos(lam);
      const z =
        Math.sin(latRad) * Math.sin(phi) +
        Math.cos(latRad) * Math.cos(phi) * Math.cos(lam);
      return {
        sx: cx + radius * x,
        sy: cy - radius * y,
        visible: z > -0.05,
        depth: z,
      };
    };

    // Draw latitude parallels
    ctx.lineWidth = 0.7;
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.strokeStyle = lat === 0 ? 'rgba(0, 245, 255, 0.35)' : 'rgba(0, 245, 255, 0.14)';
      ctx.beginPath();
      let started = false;
      for (let lng = -180; lng <= 180; lng += 8) {
        const pt = project(lat, lng);
        if (pt.visible) {
          if (!started) {
            ctx.moveTo(pt.sx, pt.sy);
            started = true;
          } else {
            ctx.lineTo(pt.sx, pt.sy);
          }
        } else {
          started = false;
        }
      }
      ctx.stroke();
    }

    // Draw longitude meridians
    for (let lng = -180; lng < 180; lng += 30) {
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.12)';
      ctx.beginPath();
      let started = false;
      for (let lat = -85; lat <= 85; lat += 8) {
        const pt = project(lat, lng);
        if (pt.visible) {
          if (!started) {
            ctx.moveTo(pt.sx, pt.sy);
            started = true;
          } else {
            ctx.lineTo(pt.sx, pt.sy);
          }
        } else {
          started = false;
        }
      }
      ctx.stroke();
    }

    // Connection arcs between visible nodes
    const projectedNodes = filteredNodes.map((n) => ({ node: n, ...project(n.lat, n.lng) }));
    const visibleNodes = projectedNodes.filter((p) => p.visible);

    ctx.lineWidth = 1;
    for (let i = 0; i < visibleNodes.length - 1; i++) {
      const a = visibleNodes[i];
      const b = visibleNodes[i + 1];
      ctx.strokeStyle = 'rgba(255, 53, 211, 0.32)';
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      const midX = (a.sx + b.sx) / 2;
      const midY = (a.sy + b.sy) / 2 - 16;
      ctx.quadraticCurveTo(midX, midY, b.sx, b.sy);
      ctx.stroke();
    }

    // Draw nodes
    for (const p of visibleNodes) {
      const color =
        p.node.kind === 'centre'
          ? '#00F5FF'
          : p.node.kind === 'campaign'
          ? '#FF35D3'
          : p.node.kind === 'organisation'
          ? '#10B981'
          : '#F59E0B';
      const isSelected = selectedNode?.id === p.node.id;

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, isSelected ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, isSelected ? 11 : 7, 0, Math.PI * 2);
      ctx.stroke();

      if (!compact || isSelected) {
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillText(p.node.city, p.sx + 10, p.sy + 3);
      }
    }
  }, [rotation, filteredNodes, selectedNode, compact]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const size = compact ? 320 : 420;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size * 0.39;
    const lonRad = (rotation.lon * Math.PI) / 180;
    const latRad = (rotation.lat * Math.PI) / 180;

    let closest: GlobeNode | null = null;
    let bestDist = 24;
    for (const n of filteredNodes) {
      const phi = (n.lat * Math.PI) / 180;
      const lam = (n.lng * Math.PI) / 180 - lonRad;
      const x = Math.cos(phi) * Math.sin(lam);
      const y =
        Math.cos(latRad) * Math.sin(phi) -
        Math.sin(latRad) * Math.cos(phi) * Math.cos(lam);
      const z =
        Math.sin(latRad) * Math.sin(phi) +
        Math.cos(latRad) * Math.cos(phi) * Math.cos(lam);
      if (z <= -0.05) continue;
      const sx = cx + radius * x;
      const sy = cy - radius * y;
      const d = Math.hypot(clickX - sx, clickY - sy);
      if (d < bestDist) {
        bestDist = d;
        closest = n;
      }
    }
    if (closest) {
      setSelectedNode(closest);
      onSelectNode?.(closest);
    }
  };

  return (
    <div className="holo-panel rounded-xl p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono text-[#00F5FF]">
          <Globe className="w-4 h-4" />
          <span>Interactive Planetary Node Mesh</span>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Filter globe by country"
            value={filterCountry}
            onChange={(e) => setFilterCountry(e.target.value)}
            className="bg-[#060A12] border border-cyan-500/30 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-[#00F5FF]"
          >
            <option value="all">All Regions</option>
            <option value="India">India</option>
          </select>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="p-1.5 rounded border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/10"
            title={autoRotate ? 'Pause rotation' : 'Resume rotation'}
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setRotation({ lon: 78, lat: 18 })}
            className="p-1.5 rounded border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/10"
            title="Focus India"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex justify-center">
        <canvas
          ref={canvasRef}
          style={{ width: compact ? 320 : 420, height: compact ? 320 : 420 }}
          className="cursor-grab active:cursor-grabbing max-w-full"
          onClick={handleCanvasClick}
          onMouseDown={(e) => {
            draggingRef.current = { active: true, x: e.clientX, y: e.clientY };
            setAutoRotate(false);
          }}
          onMouseMove={(e) => {
            if (!draggingRef.current.active) return;
            const dx = e.clientX - draggingRef.current.x;
            const dy = e.clientY - draggingRef.current.y;
            draggingRef.current = { active: true, x: e.clientX, y: e.clientY };
            setRotation((prev) => ({
              lon: prev.lon - dx * 0.45,
              lat: Math.max(-65, Math.min(65, prev.lat + dy * 0.35)),
            }));
          }}
          onMouseUp={() => {
            draggingRef.current.active = false;
          }}
          onMouseLeave={() => {
            draggingRef.current.active = false;
          }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-cyan-500/15 pt-2.5 text-xs">
        <div className="flex items-center gap-3 text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#00F5FF]" /> Centres
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#FF35D3]" /> Campaigns
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" /> Organisations
          </span>
        </div>
        <span className="font-mono text-slate-400">{filteredNodes.length} active nodes</span>
      </div>

      {selectedNode && (
        <div className="rounded-lg bg-[#050810] border border-cyan-500/20 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-white truncate">{selectedNode.label}</span>
            <span className="font-mono text-[#00F5FF] shrink-0">{selectedNode.city}</span>
          </div>
          <p className="text-slate-400 mt-1">{selectedNode.meta}</p>
        </div>
      )}
    </div>
  );
};
