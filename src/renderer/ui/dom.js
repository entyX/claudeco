/** Builds elements. Text always goes in as text, never as HTML. */
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'style') Object.assign(e.style, v); else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false)); return e;
}
/** 24 by 24 line drawings, used on the page and on the console's real buttons. */
export const ICONS = {
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', pencil: 'M5 19l1-4L16 5l3 3L9 18l-4 1z',
  building: 'M5 20V6l7-3v17M12 9h7v11M3 20h18M8 8v0M8 12v0M8 16v0M15.5 13v0M15.5 16.500v0', team: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c0-3 2.700-5 6-5s6 2 6 5M16 11a2.500 2.500 0 100-5M17 14c2.500.3 4 2 4 5',
  replay: 'M4 12a8 8 0 108-8 8 8 0 00-6 2.700M5 3v4h4M12 8v4.500l3 1.500', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', float: 'M4 14l8 4 8-4M4 10l8-4 8 4-8 4z', desk: 'M4 9l8-4 8 4M4 13l8 4 8-4-8-4z', sound: 'M4 10v4h3l5 4V6l-5 4zM16 9c1.500 1.500 1.500 4.500 0 6M18.500 6.500c3 3 3 8 0 11', mute: 'M4 10v4h3l5 4V6l-5 4zM16 10l5 5M21 10l-5 5', grip: 'M9 6v0M15 6v0M9 12v0M15 12v0M9 18v0M15 18v0', screen: 'M4 5h16v11H4zM9 20h6M12 16v4', bell: 'M6 16V11a6 6 0 0112 0v5l1.500 2h-15zM10 20.500h4', corner: 'M19 9L9 19M19 15l-4 4',
  music: 'M9 18V5l11-2v12.500M9 18a3 2.500 0 11-6 0 3 2.500 0 016 0zM20 15.500a3 2.500 0 11-6 0 3 2.500 0 016 0z', chat: 'M4 5h16v11h-9l-4.500 4v-4H4zM8.500 10.500v.2M12 10.500v.2M15.500 10.500v.2', home: 'M4 11.500L12 4l8 7.500M6 10v10h12V10M10 20v-5.500h4V20', zoom: 'M10.500 17a6.500 6.500 0 100-13 6.500 6.500 0 000 13zM15.300 15.300L21 21M10.500 7.800v5.400M7.800 10.500h5.400',
  gear: 'M10.1 5.3L10.4 2.5L13.6 2.5L13.9 5.3L15.5 5.9L17.5 4.2L19.8 6.5L18.1 8.5L18.7 10.1L21.5 10.4L21.5 13.6L18.7 13.9L18.1 15.5L19.8 17.5L17.5 19.8L15.5 18.1L13.9 18.7L13.6 21.5L10.4 21.5L10.1 18.7L8.5 18.1L6.5 19.8L4.2 17.5L5.9 15.5L5.3 13.9L2.5 13.6L2.5 10.4L5.3 10.1L5.9 8.5L4.2 6.5L6.5 4.2L8.5 5.9zM12 9.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6z', clip: 'M19.500 11.500l-7.800 7.800a4.600 4.600 0 01-6.500-6.500l8.300-8.300a3.100 3.100 0 014.400 4.400l-8.300 8.300a1.500 1.500 0 01-2.200-2.200l7.300-7.300', send: 'M4 12l16-7.500-5 16-3.500-6.500zM11.500 14L20 4.500', slash: 'M15 4L9 20', next: 'M6 5l9 7-9 7zM18.500 5v14', prev: 'M18 5l-9 7 9 7zM5.500 5v14', stop: 'M7 7h10v10H7z', trash: 'M4.500 7h15M9 7V4h6v3M6.500 7l1 13h9l1-13M10.500 11v5.500M13.500 11v5.500', file: 'M6 3h8l4.500 4.500V21H6zM14 3v5h4.500', check: 'M5 12.500l4.500 4.500L19 7.500',
  down: 'M5 9l7 7 7-7', expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7', folder: 'M3.500 6h6l2 2.500h9V19h-17z', shirt: 'M9 4L4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 01-6 0z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', badge: 'M5 5h14v15H5zM10 5V3h4v2M12 13a2 2 0 100-4 2 2 0 000 4zM8.500 17c.5-2 6.500-2 7 0',
  door: 'M6 20V4h11v16M3 20h18M13.500 12v.5', rooms: 'M3.500 5h17v14h-17zM12 5v4M12 15v4M12 12h8.500', rotate: 'M19.500 12a7.500 7.500 0 11-2.500-5.600M17.500 2.500v4.200h-4.200', mail: 'M3.500 6h17v12h-17zM4 7l8 6.500L20 7',
};
export function icon(name) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONS[name]); s.append(p); return s; }
export const button = (label, ic, onclick, cls = 'key') => h('button', { class: cls, type: 'button', 'aria-label': label, title: label, onclick }, icon(ic));
