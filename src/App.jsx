import React, { useState, useEffect } from 'react';
import {
  Trash2,
  Plus,
  Move,
  GitBranch,
  Save,
  Upload,
  FileText,
  Download,
  X,
  Copy,
  Check,
} from 'lucide-react';
import { v4 as uuid } from 'uuid';
import './styles.css';

export default function ChoicePathEditor() {
  const [nodes, setNodes] = useState([
    {
      id: uuid(),
      x: 400,
      y: 100,
      text: 'Game Start',
      color: '#10b981',
      type: 'start',
    },
  ]);

  const [connections, setConnections] = useState([]);
  const [selectedNode, setSelectedNode] = useState(null);
  const [connectingFrom, setConnectingFrom] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [editingNode, setEditingNode] = useState(null);
  const [hoveredConnection, setHoveredConnection] = useState(null);
  
  // Modal states
  const [showExportModal, setShowExportModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [exportedJSON, setExportedJSON] = useState('');
  const [importJSON, setImportJSON] = useState('');
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState('');

  const nodeColors = ['#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#f97316', '#ef4444'];

  const getNodeById = (id) => nodes.find((n) => n.id === id);

  const addNode = () => {
    setNodes((prev) => [
      ...prev,
      {
        id: uuid(),
        x: 400 + Math.random() * 40,
        y: 200 + prev.length * 40,
        text: `New Choice ${prev.length}`,
        color: '#3b82f6',
        type: 'choice',
      },
    ]);
  };

  const deleteNode = (id) => {
    if (getNodeById(id)?.type === 'start') return;
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setConnections((prev) => prev.filter((c) => c.from !== id && c.to !== id));
    setSelectedNode(null);
  };

  const startConnection = (id) => {
    setConnectingFrom((prev) => (prev === id ? null : id));
  };

  const completeConnection = (toId) => {
    if (!connectingFrom || connectingFrom === toId) return;
    const toNode = getNodeById(toId);
    if (!toNode || toNode.type === 'start') {
      setConnectingFrom(null);
      return;
    }

    const exists = connections.some((c) => c.from === connectingFrom && c.to === toId);
    if (!exists) {
      setConnections((prev) => [...prev, { id: uuid(), from: connectingFrom, to: toId }]);
    }
    setConnectingFrom(null);
  };

  /* ---------- DRAG LOGIC ---------- */
  const startDrag = (e, id) => {
    const node = getNodeById(id);
    setDragging(id);
    setOffset({ x: e.clientX - node.x, y: e.clientY - node.y });
  };

  useEffect(() => {
    const onMouseMove = (e) => {
      if (!dragging) return;
      setNodes((prev) =>
        prev.map((n) => (n.id === dragging ? { ...n, x: e.clientX - offset.x, y: e.clientY - offset.y } : n))
      );
    };
    const stopDrag = () => setDragging(null);

    if (dragging) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', stopDrag);
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', stopDrag);
    };
  }, [dragging, offset]);

  /* ---------- EXPORT MODAL ---------- */
  const openExportModal = () => {
    const data = {
      nodes,
      connections,
      metadata: {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        nodeCount: nodes.length,
        connectionCount: connections.length
      }
    };
    
    const jsonString = JSON.stringify(data, null, 2);
    setExportedJSON(jsonString);
    setShowExportModal(true);
    setCopied(false);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(exportedJSON).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const downloadJSON = () => {
    const blob = new Blob([exportedJSON], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `choice-tree-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  /* ---------- IMPORT MODAL ---------- */
  const openImportModal = () => {
    setShowImportModal(true);
    setImportJSON('');
    setImportError('');
  };

  const handleImport = () => {
    setImportError('');
    
    try {
      const data = JSON.parse(importJSON);
      
      // Validate the imported data
      if (!data.nodes || !Array.isArray(data.nodes)) {
        setImportError("Invalid JSON: 'nodes' array is missing");
        return;
      }
      
      if (!data.connections || !Array.isArray(data.connections)) {
        setImportError("Invalid JSON: 'connections' array is missing");
        return;
      }

      // Validate node structure
      const isValidNode = data.nodes.every(node => 
        node.id && 
        typeof node.x === 'number' && 
        typeof node.y === 'number' && 
        node.text && 
        node.color && 
        node.type
      );

      if (!isValidNode) {
        setImportError("Invalid JSON: nodes must have id, x, y, text, color, and type properties");
        return;
      }

      // Validate connection structure
      const isValidConnection = data.connections.every(conn => 
        conn.id && conn.from && conn.to
      );

      if (!isValidConnection) {
        setImportError("Invalid JSON: connections must have id, from, and to properties");
        return;
      }

      // All validations passed, import the data
      setNodes(data.nodes);
      setConnections(data.connections);
      setSelectedNode(null);
      setConnectingFrom(null);
      setEditingNode(null);
      
      // Close modal
      setShowImportModal(false);
      setImportJSON('');
    } catch (err) {
      setImportError(`Error parsing JSON: ${err.message}`);
    }
  };

  /* ---------- EXPORT AS TEXT ---------- */
  const exportAsText = () => {
    let output = "CHOICE TREE EXPORT\n==================\n\n";
    const visited = new Set();

    const walk = (nodeId, depth = 0) => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);
      
      const node = nodes.find(n => n.id === nodeId);
      if (!node) return;

      output += `${"  ".repeat(depth)}• ${node.text}\n`;

      const children = connections
        .filter(c => c.from === nodeId)
        .map(c => c.to);

      children.forEach(childId => walk(childId, depth + 1));
    };

    const startNode = nodes.find(n => n.type === 'start');
    if (startNode) {
      walk(startNode.id);
    } else {
      nodes.forEach(n => walk(n.id));
    }

    const blob = new Blob([output], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `choice-tree-${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const clearAll = () => {
    if (window.confirm('Clear everything? This will delete all nodes and connections.')) {
      setNodes([{ id: uuid(), x: 400, y: 100, text: 'Game Start', color: '#10b981', type: 'start' }]);
      setConnections([]);
      setSelectedNode(null);
      setConnectingFrom(null);
      setEditingNode(null);
    }
  };

  return (
    <div className="app-container">
      <header className="header">
        <div className="logo"><GitBranch size={20} /> Choice Path Editor</div>
        <div className="header-actions">
          <button onClick={openImportModal}><Upload size={16} /> Import JSON</button>
          <button onClick={openExportModal}><Download size={16} /> Export JSON</button>
          <button onClick={clearAll} className="btn-danger"><Trash2 size={16} /> Clear</button>
          <button onClick={addNode} className="btn-primary"><Plus size={16} /> Add Node</button>
        </div>
      </header>

      <div className="canvas">
        <svg className="connections-svg">
          {connections.map((c) => {
            const f = getNodeById(c.from);
            const t = getNodeById(c.to);
            if (!f || !t) return null;
            return (
              <line
                key={c.id}
                x1={f.x + 100}
                y1={f.y + 40}
                x2={t.x + 100}
                y2={t.y}
                stroke={hoveredConnection === c.id ? '#ef4444' : '#6366f1'}
                strokeWidth="3"
                onMouseEnter={() => setHoveredConnection(c.id)}
                onMouseLeave={() => setHoveredConnection(null)}
                onClick={() => setConnections(p => p.filter(x => x.id !== c.id))}
                style={{ cursor: 'pointer' }}
              />
            );
          })}
        </svg>

        {nodes.map((n) => (
          <div
            key={n.id}
            className={`node ${selectedNode === n.id ? 'selected' : ''} ${connectingFrom === n.id ? 'connecting' : ''}`}
            style={{ left: n.x, top: n.y }}
          >
            <div
              className="node-header"
              style={{ background: n.color }}
              onMouseDown={(e) => startDrag(e, n.id)}
            >
              <Move size={14} /> <span>{n.type.toUpperCase()}</span>
              {n.type !== 'start' && (
                <Trash2 size={14} className="delete-icon" onClick={() => deleteNode(n.id)} />
              )}
            </div>

            <div className="node-body" onClick={() => setSelectedNode(n.id)}>
              {editingNode === n.id ? (
                <textarea
                  value={n.text}
                  autoFocus
                  onBlur={() => setEditingNode(null)}
                  onChange={(e) =>
                    setNodes(prev => prev.map(x => x.id === n.id ? { ...x, text: e.target.value } : x))
                  }
                />
              ) : (
                <div className="text-display" onDoubleClick={() => setEditingNode(n.id)}>{n.text}</div>
              )}
            </div>

            {selectedNode === n.id && (
              <div className="node-footer">
                <div className="color-row">
                  {nodeColors.map((c) => (
                    <div
                      key={c}
                      className="color-dot"
                      style={{ background: c, border: n.color === c ? '2px solid white' : 'none' }}
                      onClick={() => setNodes(p => p.map(x => x.id === n.id ? { ...x, color: c } : x))}
                    />
                  ))}
                </div>
                <div className="action-row">
                  <button onClick={() => startConnection(n.id)}>
                    {connectingFrom === n.id ? 'Cancel' : 'Connect'}
                  </button>
                  {connectingFrom && connectingFrom !== n.id && (
                    <button className="btn-link" onClick={() => completeConnection(n.id)}>Link Here</button>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* EXPORT MODAL */}
      {showExportModal && (
        <div className="modal-overlay" onClick={() => setShowExportModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Export JSON</h2>
              <button className="close-btn" onClick={() => setShowExportModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <p className="modal-description">Copy the JSON below or download it as a file:</p>
              <textarea
                className="json-textarea"
                value={exportedJSON}
                readOnly
                rows={15}
              />
            </div>
            <div className="modal-footer">
              <button onClick={copyToClipboard} className="btn-primary">
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Copied!' : 'Copy to Clipboard'}
              </button>
              <button onClick={downloadJSON}>
                <Download size={16} /> Download File
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IMPORT MODAL */}
      {showImportModal && (
        <div className="modal-overlay" onClick={() => setShowImportModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Import JSON</h2>
              <button className="close-btn" onClick={() => setShowImportModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <p className="modal-description">Paste your JSON data below:</p>
              <textarea
                className="json-textarea"
                value={importJSON}
                onChange={(e) => setImportJSON(e.target.value)}
                placeholder='{"nodes": [...], "connections": [...]}'
                rows={15}
              />
              {importError && (
                <div className="error-message">{importError}</div>
              )}
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowImportModal(false)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={handleImport} className="btn-primary" disabled={!importJSON.trim()}>
                <Upload size={16} /> Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}