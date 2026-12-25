// Themes: how the same office looks. A theme changes colours, finishes, floors, walls and light, never what stands where.
// Furniture is modelled in the cozy colours; `tint` swaps each one for the theme's own. A colour starting with * glows.

/** What each cozy colour is used for, so a theme only has to name the job. */
const JOBS = {
  trim: ['#F7F1E6'], wood: ['#C98A4B', '#B5733A'], pale: ['#E9C48F'], dark: ['#8E5A2D', '#7A4B24', '#6B3F1C'], pine: ['#1F4B43'], pine2: ['#2C6359'], ink: ['#3D3553', '#2C2540', '#2A2233', '#1E1826'], shell: ['#35294A', '#473D66'],
  metal: ['#CFCAD9', '#AAB2BC', '#D5DAE0', '#9C95AB'], screen: ['#EDE9F3', '#FBF7F2', '#E3DFEA'], red: ['#C92A62'], deep: ['#A81F50', '#6E1435'], velvet: ['#A8325C'], rug: ['#B53F69'], edge: ['#EBC7A0'], sun: ['#FFE08A'], gold: ['#F2B92E', '#F4BC3A'], steel: ['#3B424C'], foot: ['#1E2126'], leaf: ['#4E9A6B'],
};
/** Fabrics, book spines, pots and folders take turns through the theme's dyes. The last two are the lighter fronts of the two cabinets. */
const DYED = ['#4F7FB5', '#C9704F', '#3F8F6C', '#8F6BBB', '#E0963F', '#3E9A96', '#C45A7E', '#5C86C4', '#7C5FA8', '#E77FA3', '#5FA9A5', '#F0B94A', '#2F8F6B', '#E0763F', '#B8872E', '#E0B040', '#6C9BD9', '#9A78C2', '#4FA3A0', '#E3A04F'], FRONTS = { '#6C9BD0': 0, '#E08D6A': 1 };
const WALLS = { '@cap': '#F7F1E6', '@skirt': '#F7F1E6', '@frame': '#F7F1E6', '@base': '#1F4B43', '@door': '#1F4B43', '@panel': '#BFD9D2', '@knob': '#F2B92E', '@mat': '#8E5A2D' };

const COZY = {
  id: 'cozy', name: 'Cozy', about: 'Warm wood, soft walls and lamplight',
  paint: ['#BCD6B4', '#B5D3DB', '#D3C6E4', '#EBD79C', '#E9C4CE', '#BFD3EA'], rugs: ['#2F8F6B', '#4F7FB5', '#8A66B0', '#C99A2E', '#C45A7E', '#4F6FB0'], shell: WALLS,
  floor: { kind: 'planks', tones: ['#D9A35F', '#D49C58', '#DDA866', '#D19853', '#D7A05C'], seam: 'rgba(96,56,22,.30)', rough: 0.7 }, wall: { kind: 'plain' }, under: '20,12,30',
  pad: { dark: 'rgba(74,38,12,.62)', light: 'rgba(255,236,196,.42)', mark: '#4A240B', glow: '#FFD35C' },
  light: { sun: 1, day: '#FFF6E6', night: '#A9B6FF', hemi: 1, sky: '#FFFFFF', dusk: '#B9BDF5', ground: '#C9A27A', lamp: '#FFC78A', low: 9, high: 34, exposure: 1.06, wash: [] },
  sheet: { bg: '#FFFFFF', ink: '#3A2440', soft: '#6E5A75', track: '#C9D5CF', bar: '#2C6359', hot: '#C92A62', dial: '#1F4B43' }, term: { bg: '#241C36', off: '#17121F', head: '#3B2F57', title: '#FFE08A' },
  sign: { bg: '#1F4B43', line: 'rgba(255,248,232,.85)', ink: '#FFF8E8', bg2: '#FFE08A', ink2: '#1F4B43' }, led: { bg: '#1C1226', dot: 'rgba(255,208,120,.09)', time: '#FFC548', date: '#FFE9A8' }, rack: ['#3B424C', '#525B67', '#4A535E', '#2B3038'], ui: {},
};
const make = ({ jobs, dyes, shell, light, floor, ...t }) => {
  const map = {}; for (const [job, c] of Object.entries(jobs)) for (const from of JOBS[job]) map[from] = c; DYED.forEach((from, i) => { map[from] = dyes[i % dyes.length]; }); for (const [from, i] of Object.entries(FRONTS)) map[from] = lift(dyes[i], 0.2);
  return { ...COZY, ...t, map, shell: { ...WALLS, ...shell }, light: { ...COZY.light, ...light }, floor };
};
function lift(hex, k) { return `#${[1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('')}`; }

export const THEMES = [
  { ...COZY, map: {} },
  make({
    id: 'game', name: 'Game studio', about: 'Neon strips, dark floors and a purple glow',
    jobs: { trim: '#5C5396', wood: '#6A5CB8', pale: '#7A6BCB', dark: '#4A4090', pine: '#1D1840', pine2: '#5B3DF5', ink: '#17132B', shell: '#1F1A3A', metal: '#6A639C', screen: '#39316B', red: '#E0218A', deep: '#A3126A', velvet: '#7A3CFF', rug: '#43348C', edge: '*#FF2FA8', sun: '*#1FE5FF', gold: '#FFB020', steel: '#1E1A38', foot: '*#7A3CFF', leaf: '#19C79A' },
    dyes: ['#5B3DF5', '#E0218A', '#00A8C6', '#8A3FFC', '#FF6A3D', '#12B5A6', '#D42BE0', '#3D6BFF'], paint: ['#4A3D92', '#38509C', '#64369A', '#4B41A0', '#692F86', '#37598F'], rugs: ['#7A3CFF', '#00A8C6', '#E0218A', '#3D5BFF', '#C22BD9', '#00B88A'],
    shell: { '@cap': '*#FF2FA8', '@skirt': '*#1FE5FF', '@frame': '#352E5E', '@base': '#17122E', '@door': '#3A2A86', '@panel': '*#7BE9FF', '@knob': '*#FF2FA8', '@mat': '#28224A' },
    floor: { kind: 'grid', tones: ['#3A3370', '#3F387A', '#353068'], seam: '#241E4A', line: '#6C7CFF', rough: 0.72 }, wall: { kind: 'panels', from: '#1FE5FF', to: '#FF2FA8' }, under: '92,34,190',
    pad: { dark: 'rgba(10,8,24,.8)', light: 'rgba(31,229,255,.55)', mark: '#9BF3FF', glow: '#D6218C' },
    light: { sun: 0.42, day: '#D9D2FF', night: '#8E86FF', hemi: 0.72, sky: '#C9BEFF', dusk: '#8F83F0', ground: '#5A3AA8', lamp: '#D9C4FF', low: 10, high: 25, exposure: 1.12, wash: [{ at: [1.6, 2.7, 6.0], color: '#1FE5FF', power: 13 }, { at: [8.2, 2.7, 1.6], color: '#FF2FA8', power: 17 }] },
    sheet: { bg: '#17132B', ink: '#F3EEFF', soft: '#B7AEE6', track: '#3A3368', bar: '#1FE5FF', hot: '#FF4FA0', dial: '#1FE5FF', lit: true }, term: { bg: '#120E24', off: '#0E0B1B', head: '#3A1F6E', title: '#1FE5FF' }, sign: { bg: '#17122E', line: '#FF2FA8', ink: '#FFE3F4', bg2: '#17122E', ink2: '#D8FBFF', line2: '#1FE5FF', glow: true }, led: { bg: '#0E0B1B', dot: 'rgba(120,160,255,.13)', time: '#1FE5FF', date: '#FF8FD0' }, rack: ['#1E1A38', '#302A58', '#29244C', '#120F22'],
    ui: { pine: '#4B2FD6', pine2: '#5B3DF5', butter: '#9BF3FF', butterd: '#4FB9C9', rasp: '#CC1479', raspd: '#860B4E', raspl: '#DE2B8E', plum: '#1E1648', soft: '#5D5488', mist: '#EEEBFB', photo: '#D9D3F7', photoin: '#C5F6FF', wood: '#2F2760', woodl: '#5A4CA6', woodd: '#17122E', glass1: 'rgb(38 28 82 / .84)', glass2: 'rgb(26 18 58 / .74)', glassink: '#F1ECFF', glassline: 'rgb(31 229 255 / .6)', glassglow: 'rgb(170 150 255 / .35)' },
  }),
  make({
    id: 'video', name: 'Video studio', about: 'Charcoal, walnut, and teal and orange light',
    jobs: { trim: '#3A3D44', wood: '#8A5B3C', pale: '#9A6A47', dark: '#4E3626', pine: '#23282D', pine2: '#3E5660', ink: '#1B1C21', shell: '#1F2126', metal: '#969AA2', screen: '#34373E', red: '#D9552B', deep: '#9C3518', velvet: '#2F3E46', rug: '#3B3F47', edge: '#C9793A', sun: '#FFB347', gold: '#E0A03A', steel: '#26292F', foot: '#141518', leaf: '#5C8C62' },
    dyes: ['#2F6F78', '#D9772B', '#59636F', '#B4532A', '#3E8791', '#9AA0A8', '#E0A03A', '#5A7186'], paint: ['#6A6F78', '#63727B', '#746C7A', '#777167', '#7B6A6B', '#647482'], rugs: ['#2F7F88', '#D9772B', '#6C7682', '#C08A2E', '#B4532A', '#4E7391'],
    shell: { '@cap': '#24262B', '@skirt': '#24262B', '@frame': '#24262B', '@base': '#17181C', '@door': '#7A4E33', '@panel': '#9FB9BE', '@knob': '#E0A03A', '@mat': '#2A2C31' },
    floor: { kind: 'carpet', tones: ['#5B5E66', '#565961', '#60636B'], seam: 'rgba(20,20,26,.35)', rough: 1 }, wall: { kind: 'slats', from: '#1E8E9C', to: '#1E8E9C', soft: true }, under: '14,14,18',
    pad: { dark: 'rgba(16,16,20,.75)', light: 'rgba(255,190,120,.38)', mark: '#FFD9A6', glow: '#C9612A' },
    light: { sun: 0.62, day: '#FFF1E0', night: '#9DB6C8', hemi: 0.84, sky: '#F1F3F7', dusk: '#A9BAC8', ground: '#77706E', lamp: '#FFE3C6', low: 10, high: 30, exposure: 1.1, wash: [{ at: [1.4, 2.7, 6.6], color: '#2FC6D6', power: 17 }, { at: [9.6, 2.7, 1.5], color: '#FF8A3D', power: 16 }] },
    sheet: { bg: '#22252A', ink: '#F5F1EA', soft: '#B5B8BE', track: '#41464E', bar: '#3FB3C0', hot: '#FF7A45', dial: '#FF9A4D', lit: true }, term: { bg: '#17191D', off: '#101114', head: '#2E3238', title: '#FFB347' }, sign: { bg: '#1B1C21', line: '#D9772B', ink: '#FFF3E4', bg2: '#D9772B', ink2: '#1B1C21' }, led: { bg: '#121316', dot: 'rgba(255,150,80,.1)', time: '#FF8A3D', date: '#8FE0EA' }, rack: ['#26292F', '#3C4048', '#34383F', '#17181C'],
    ui: { pine: '#2F5560', pine2: '#3B6C79', butter: '#FFC98A', butterd: '#C58A4C', rasp: '#BF4519', raspd: '#7E2B0D', raspl: '#D25526', plum: '#23252B', soft: '#5C616A', mist: '#EEF0F2', photo: '#CDD3D8', photoin: '#FFE0BD', wood: '#6B4630', woodl: '#93664A', woodd: '#3B2A20', glass1: 'rgb(42 45 51 / .86)', glass2: 'rgb(28 30 35 / .76)', glassink: '#F7F2EA', glassline: 'rgb(255 180 110 / .45)', glassglow: 'rgb(255 214 170 / .22)' },
  }),
  make({
    id: 'corporate', name: 'Corporate', about: 'White desks, navy chairs and bright daylight',
    jobs: { trim: '#FFFFFF', wood: '#DCC6A2', pale: '#F5F7FA', dark: '#94A0AF', pine: '#1F3A5F', pine2: '#2F5C92', ink: '#2D3746', shell: '#2D3746', metal: '#C3CBD5', screen: '#DDE3EA', red: '#1F5FAE', deep: '#163F77', velvet: '#24406B', rug: '#4A6C96', edge: '#E3EAF1', sun: '#F2C14E', gold: '#C7A24A', steel: '#4A5666', foot: '#2D3746', leaf: '#5C9A78' },
    dyes: ['#2A5A97', '#6B7C91', '#3C87C4', '#8E9DAF', '#24406B', '#5AA3CC', '#C7A24A', '#4A6C96'], paint: ['#E6ECF1', '#DFE9F2', '#E7E8F1', '#ECEBE4', '#EFE8EB', '#DDEAEF'], rugs: ['#2F6DB0', '#24406B', '#5B6B9F', '#8796A8', '#3C87C4', '#1F5F7A'],
    shell: { '@cap': '#C4CEDA', '@skirt': '#8296AC', '@frame': '#FFFFFF', '@base': '#33455C', '@door': '#5F8FB8', '@panel': '#E3F0F8', '@knob': '#E6EBF0', '@mat': '#55677D' },
    floor: { kind: 'carpet', tones: ['#A7B2C0', '#9FABBA', '#AFB9C6'], seam: 'rgba(50,66,88,.20)', rough: 1 }, wall: { kind: 'band', band: 'rgba(47,92,146,.30)' }, under: '20,28,44',
    pad: { dark: 'rgba(40,56,78,.55)', light: 'rgba(255,255,255,.55)', mark: '#1F3A5F', glow: '#F7FAFD' },
    light: { sun: 1.02, day: '#FFFFFF', night: '#C4D2F2', hemi: 1.06, sky: '#F7FAFF', dusk: '#D3DDF6', ground: '#AEB8C6', lamp: '#F1F5FF', low: 9, high: 30, exposure: 1.02, wash: [] },
    sheet: { bg: '#FFFFFF', ink: '#1D2B3E', soft: '#5A6A7E', track: '#D5DEE8', bar: '#2F6DB0', hot: '#C4302B', dial: '#1F5FAE' }, term: { bg: '#18222F', off: '#111822', head: '#2B3B50', title: '#9CCBF2' }, sign: { bg: '#1F3A5F', line: 'rgba(255,255,255,.7)', ink: '#FFFFFF', bg2: '#FFFFFF', ink2: '#1F3A5F' }, led: { bg: '#141C27', dot: 'rgba(170,210,255,.1)', time: '#E8F3FF', date: '#8CC4F5' }, rack: ['#4A5666', '#66748A', '#5B687C', '#333D4B'],
    ui: { pine: '#1F3A5F', pine2: '#2F5C92', butter: '#D3E5F7', butterd: '#9DB9D6', rasp: '#1F5FAE', raspd: '#143F76', raspl: '#2A70C4', plum: '#1D2B3E', soft: '#55647A', mist: '#ECF1F6', photo: '#D8E3EE', photoin: '#FBEBC4', wood: '#8E9DAF', woodl: '#B4C0CE', woodd: '#64748A' },
  }),
  make({
    id: 'garden', name: 'Greenhouse', about: 'Pale wood, leafy greens and sunshine',
    jobs: { trim: '#FFFFFF', wood: '#CFA873', pale: '#E7D0A5', dark: '#A97F4E', pine: '#3F6B43', pine2: '#5C8A57', ink: '#4E5144', shell: '#46563F', metal: '#C7CCBB', screen: '#F6F4EA', red: '#D9694F', deep: '#A94A35', velvet: '#7FA36B', rug: '#8DB07A', edge: '#F3EBD6', sun: '#F6D365', gold: '#D9A441', steel: '#5A6B55', foot: '#3F4B3B', leaf: '#4F9A55' },
    dyes: ['#6E9B5E', '#D98E73', '#A7BE8A', '#C97B54', '#5F9A86', '#E3B85C', '#B59C7A', '#8FAE7A'], paint: ['#EDF1DF', '#E4F0E6', '#F1EBDA', '#EDF2D6', '#F3E8DF', '#E1EEEA'], rugs: ['#7FA36B', '#5F9A86', '#C98F6B', '#D6AE55', '#D98E73', '#8AA96A'],
    shell: { '@cap': '#FFFFFF', '@skirt': '#CFDDBC', '@frame': '#FFFFFF', '@base': '#5B7F4E', '@door': '#6F9A60', '@panel': '#EAF5E4', '@knob': '#D9A441', '@mat': '#B98F5A' },
    floor: { kind: 'planks', tones: ['#E2CFAE', '#DBC7A4', '#E8D7BA', '#D6C19D', '#DFCBAA'], seam: 'rgba(110,86,50,.24)', rough: 0.8 }, wall: { kind: 'boards' }, under: '26,38,20',
    pad: { dark: 'rgba(92,72,40,.5)', light: 'rgba(255,255,255,.6)', mark: '#3F6B43', glow: '#CDE3A8' },
    light: { sun: 1.1, day: '#FFF8DA', night: '#BCD0E8', hemi: 1, sky: '#FCFFF4', dusk: '#C4D3E4', ground: '#B9D09A', lamp: '#FFE2A8', low: 9, high: 32, exposure: 1.04, wash: [] },
    sheet: { bg: '#FFFEF8', ink: '#2F3A2C', soft: '#5F6B57', track: '#DCE5CE', bar: '#5C8A57', hot: '#C24A2E', dial: '#3F6B43' }, term: { bg: '#24301F', off: '#192116', head: '#3A4C32', title: '#F6D365' }, sign: { bg: '#3F6B43', line: 'rgba(255,255,246,.85)', ink: '#FFFFF4', bg2: '#F6D365', ink2: '#3F6B43' }, led: { bg: '#1B2618', dot: 'rgba(214,255,160,.09)', time: '#CBEF7B', date: '#F6E7A6' }, rack: ['#5A6B55', '#75876E', '#6A7C64', '#3F4B3B'],
    ui: { pine: '#3F6B43', pine2: '#4F7D4C', butter: '#F6DF8E', butterd: '#CDAF55', rasp: '#B9472E', raspd: '#7D2C1A', raspl: '#CC5638', plum: '#2F3A2C', soft: '#5B6853', mist: '#EFF4E6', photo: '#DCE9CE', photoin: '#FBEBB8', wood: '#B98F5A', woodl: '#DDB987', woodd: '#8A6538' },
  }),
  make({
    id: 'candy', name: 'Candy shop', about: 'Pastels, polka dots and a checkered floor',
    jobs: { trim: '#FFFFFF', wood: '#FFC09A', pale: '#FFEBD6', dark: '#E88CB2', pine: '#8A63C9', pine2: '#A67FE0', ink: '#7A5C93', shell: '#8A63C9', metal: '#E3D8F3', screen: '#FFFFFF', red: '#FF6FA5', deep: '#E24E88', velvet: '#FF8DB8', rug: '#FFA9CB', edge: '#FFF6D6', sun: '#FFE37A', gold: '#FFC94D', steel: '#9A79C4', foot: '#7A5C93', leaf: '#63CFA0' },
    dyes: ['#79C3F0', '#FF9E7A', '#74D9B4', '#C59BF0', '#FFC75F', '#63D1C8', '#F58FC0', '#9DB4FF'], paint: ['#B4EBD8', '#BCDFFC', '#DECBFA', '#FCE9A8', '#FFC9DD', '#BFECF2'], rugs: ['#63CFA0', '#79B8F0', '#B98CF0', '#FFC24D', '#F58FC0', '#8FA5FF'],
    shell: { '@cap': '#FFFFFF', '@skirt': '#FFFFFF', '@frame': '#FFFFFF', '@base': '#F27FB2', '@door': '#B08CF0', '@panel': '#E6F8FF', '@knob': '#FFE37A', '@mat': '#F58FC0' },
    floor: { kind: 'checker', tones: ['#FFD3E4', '#FFF5EC'], seam: 'rgba(214,120,160,.22)', rough: 0.45 }, wall: { kind: 'dots' }, under: '96,34,92',
    pad: { dark: 'rgba(190,80,130,.5)', light: 'rgba(255,255,255,.7)', mark: '#8A3FA0', glow: '#FFE37A' },
    light: { sun: 0.95, day: '#FFF7F2', night: '#CDBBFF', hemi: 1.04, sky: '#FFF8FC', dusk: '#DCCBFA', ground: '#FFC4DA', lamp: '#FFD9C8', low: 9, high: 30, exposure: 1.03, wash: [] },
    sheet: { bg: '#FFFDFB', ink: '#4A2A5E', soft: '#7A5C93', track: '#F3DDEB', bar: '#A67FE0', hot: '#D6357F', dial: '#F2649C' }, term: { bg: '#3A2352', off: '#281838', head: '#5A3A7E', title: '#FFE37A' }, sign: { bg: '#FF6FA5', line: 'rgba(255,255,255,.9)', ink: '#FFFFFF', bg2: '#FFE37A', ink2: '#A83A74' }, led: { bg: '#3A2352', dot: 'rgba(255,190,225,.12)', time: '#FFE37A', date: '#FFB3D4' }, rack: ['#9A79C4', '#B79ADB', '#AB8CD1', '#6F5296'],
    ui: { pine: '#7A4FC0', pine2: '#8D63D2', butter: '#FFE37A', butterd: '#DDB74A', rasp: '#CF2F78', raspd: '#971F55', raspl: '#E44C92', plum: '#4A2A5E', soft: '#755A86', mist: '#FBEFF6', photo: '#FBDDEB', photoin: '#FFF0B8', wood: '#F58FC0', woodl: '#FFBCD9', woodd: '#CC5F95' },
  }),
];
/** The theme in use. */
export let T = THEMES[0];
export const themeOf = (id) => THEMES.find((t) => t.id === id) || THEMES[0];
export function useTheme(id) { T = themeOf(id); return T; }
/** The theme's version of a cozy colour, or of a part of the building such as '@cap'. May start with * when it glows. */
export const tint = (c) => (typeof c !== 'string' ? c : c[0] === '@' ? T.shell[c] : T.map[c] ?? c);
/** The same as an ordinary colour. */
export const hue = (c) => { const t = tint(c); return typeof t === 'string' && t[0] === '*' ? t.slice(1) : t; };
const made = new Map();
/** Pictures made once for each theme. */
export function once(name, fn) { const k = `${T.id} ${name}`; if (!made.has(k)) made.set(k, fn(T)); return made.get(k); }
