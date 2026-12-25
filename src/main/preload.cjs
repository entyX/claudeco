const { contextBridge, ipcRenderer, webUtils } = require('electron');
const call = (name) => (...args) => ipcRenderer.invoke(name, ...args);
const on = (name) => (fn) => { ipcRenderer.on(name, (_e, data) => fn(data)); };
contextBridge.exposeInMainWorld('office', {
  init: call('init'), set: call('set'), hire: call('hire'), update: call('update'), letGo: call('letGo'), history: call('history'), copy: call('copy'), layer: call('layer'), hide: call('hide'),
  dock: call('dock'), size: call('size'), login: call('login'), say: call('say'), nudge: call('nudge'), chats: call('chats'), gone: call('gone'), pack: call('pack'), answer: call('answer'), stop: call('stop'), letGoChat: call('letGoChat'), chatState: call('chatState'), commands: call('commands'), handOver: call('handOver'), pickFiles: call('pickFiles'), attach: call('attach'), music: call('music'), files: call('files'), takeFile: call('takeFile'), pickOffice: call('pickOffice'), eta: call('eta'), limit: call('limit'), pathOf: (file) => webUtils.getPathForFile(file),
  star: { room: call('star:room'), land: call('star:land'), away: call('star:away'), home: call('star:home'), show: call('star:show'), done: call('star:done'), open: () => ipcRenderer.send('star:open'), talk: () => ipcRenderer.send('star:talk'), chat: call('star:chat'), pull: (on) => ipcRenderer.send('star:pull', !!on), drag: (on) => ipcRenderer.send('star:drag', !!on), solid: (yes) => ipcRenderer.send('star:solid', !!yes) }, onPocket: on('pocket'), onBeside: on('beside'),
  shape: (rects) => ipcRenderer.send('shape', rects), quit: call('quit'), solid: (yes) => ipcRenderer.send('solid', !!yes), drag: (mode) => ipcRenderer.send('drag', mode), attention: (n) => ipcRenderer.send('attention', n),
  onEvents: on('events'), onStaff: on('staff'), onLayer: on('layer'), onUsage: on('usage'), onCommand: on('command'), onChat: on('chat'), onLogin: on('login'), onPointer: on('pointer'),
});
