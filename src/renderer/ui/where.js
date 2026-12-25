// What things are called on this computer: the keys, the file window, and the computer itself.
const NAMES = {
  mac: { computer: 'Mac', files: 'Finder', enter: 'Return', paste: 'Command V', layer: 'Control Option O', hide: 'Control Option H', behind: 'Off tucks it behind them.' },
  windows: { computer: 'PC', files: 'File Explorer', enter: 'Enter', paste: 'Ctrl V', layer: 'Windows Alt O', hide: 'Windows Alt H', behind: 'Off lets them cover it.' },
  linux: { computer: 'computer', files: 'the file manager', enter: 'Enter', paste: 'Ctrl V', layer: 'Super Alt O', hide: 'Super Alt H', behind: 'Off lets them cover it.' },
};
/** @param p what the browser calls the system: MacIntel, Win32, Linux x86_64 */
export const wordsFor = (p) => NAMES[/mac|darwin/i.test(p) ? 'mac' : /win/i.test(p) ? 'windows' : 'linux'];
export const WORDS = wordsFor(globalThis.navigator?.platform || '');
