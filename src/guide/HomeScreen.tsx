import { useEffect, useState, type CSSProperties } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Pause, Play, Pointer, Smartphone } from "lucide-react";
import { getLang } from "../i18n";
import type { Say } from "./tips";

const say = (s: Say) => s[getLang() === "ar" ? 1 : 0];

type Device = "ipad" | "iphone" | "android" | "huawei";
/** `photo` is a real screenshot (public/guide), cut to the drawn screen with nothing personal in it, and where to press on the drawing. `pick` is the menu line to press, or the button in the window. The other lines are drawn grey: they differ from phone to phone. */
type Shot = { at: "bar" | "menu" | "window" | "home" | "app"; pick?: string; text: Say; photo?: { src: string; press: [x: number, y: number] } };
const home: Shot = { at: "home", text: ["MEDQUEST is now an icon on your Home Screen. Open it from there.", "MEDQUEST بقى أيقونة على الشاشة الرئيسية. افتحه منها."] };
const app = (browser: Say): Shot => ({ at: "app", text: [`No ${browser[0]} bars and no tab names. In the reader, press the button to leave full screen.`, `من غير شريط ${browser[1]} ولا أسماء تابات. وفي القارئ اضغط الزرار عشان تخرج من ملء الشاشة.`] });
const ownBooks: Say = ["The icon starts empty: it keeps its own books, apart from Safari. Sign in there and add your books again. Your old highlights stay in Safari.", "الأيقونة بتبدأ فاضية: ليها كتبها لوحدها بعيد عن سفاري. سجّل دخول فيها وضيف كتبك تاني. وتظليلاتك القديمة بتفضل في سفاري."];

/** Button names stay in English beside the Arabic, as the device may be in either. iPad and iPhone: the owner's own screenshots; Android: Chrome Help; Huawei: a student's tablet, its menu put into English, and consumer.huawei.com zh-cn00448896. */
const devices: Record<Device, { name: Say; shots: Shot[]; note: Say }> = {
  ipad: { name: ["iPad", "آيباد"], note: ownBooks, shots: [
    { at: "bar", photo: { src: "ipad-share", press: [561, 33] }, text: ["Open MEDQUEST in Safari and press Share, the square with an arrow.", "افتح MEDQUEST في سفاري ودوس مشاركة (Share)، المربع اللي طالع منه سهم."] },
    { at: "menu", photo: { src: "ipad-more", press: [582, 203] }, text: ["Press View More to see the whole list.", "دوس عرض المزيد (View More) عشان القايمة كلها تظهر."] },
    { at: "menu", photo: { src: "ipad-add", press: [570, 247] }, text: ["Choose Add to Home Screen.", "اختار إضافة إلى الشاشة الرئيسية (Add to Home Screen)."] },
    { at: "window", photo: { src: "ipad-done", press: [446, 105] }, text: ["Leave Open as Web App on, then press Add.", "سيب Open as Web App شغّال، وبعدها دوس إضافة (Add)."] },
    home, app(["Safari", "سفاري"])] },
  iphone: { name: ["iPhone", "آيفون"], note: ownBooks, shots: [
    { at: "bar", text: ["Open MEDQUEST in Safari and press the three dots beside the address.", "افتح MEDQUEST في سفاري ودوس التلات نقط اللي جنب العنوان."] },
    { at: "menu", photo: { src: "iphone-share", press: [190, 255] }, text: ["Press Share.", "دوس مشاركة (Share)."] },
    { at: "menu", photo: { src: "iphone-more", press: [228, 363] }, text: ["Press View More.", "دوس عرض المزيد (View More)."] },
    { at: "menu", photo: { src: "iphone-add", press: [178, 243] }, text: ["Choose Add to Home Screen.", "اختار إضافة إلى الشاشة الرئيسية (Add to Home Screen)."] },
    { at: "window", photo: { src: "iphone-done", press: [237, 42] }, text: ["Leave Open as Web App on, then press Add.", "سيب Open as Web App شغّال، وبعدها دوس إضافة (Add)."] }, home, app(["Safari", "سفاري"])] },
  android: { name: ["Android", "أندرويد"], note: ["Your books in Chrome are there in the icon too. In Samsung's browser: the three lines, Add page to, Home screen, then Add.", "كتبك اللي في كروم هتلاقيها في الأيقونة كمان. وفي متصفح سامسونج: التلات شرط، بعدها Add page to، بعدها Home screen، بعدها Add."], shots: [
    { at: "bar", text: ["Open MEDQUEST in Chrome and press the three dots at the top.", "افتح MEDQUEST في كروم ودوس التلات نقط اللي فوق."] },
    { at: "menu", pick: "Install and create shortcut", text: ["Choose Install and create shortcut. Older phones call it Add to Home screen or Install app.", "اختار Install and create shortcut. في الموبايلات الأقدم اسمها Add to Home screen أو Install app."] },
    { at: "window", pick: "Install", text: ["Press Install.", "دوس تثبيت (Install)."] },
    home, app(["Chrome", "كروم"])] },
  huawei: { name: ["Huawei", "هواوي"], note: ["The small blue lightning on the icon is normal. If your Huawei has Chrome, use the Android steps: Huawei's own browser may still show its bar.", "علامة البرق الزرقا الصغيرة على الأيقونة عادية. ولو عندك كروم على الهواوي اعمل خطوات أندرويد: متصفح هواوي ممكن يفضل يظهر شريطه."], shots: [
    { at: "bar", photo: { src: "huawei-open", press: [609, 33] }, text: ["Open MEDQUEST in Huawei Browser and press the four dots: at the top on a tablet, at the bottom on a phone.", "افتح MEDQUEST في متصفح هواوي ودوس الأربع نقط: فوق على التابلت، وتحت على الموبايل."] },
    { at: "menu", photo: { src: "huawei-add", press: [597, 62] }, text: ["Choose Add to Home screen, and confirm if it asks. On some phones: Add to, then Home screen.", "اختار إضافة إلى الشاشة الرئيسية (Add to Home screen)، وأكّد لو سألك. في موبايلات: Add to وبعدها Home screen."] },
    home, app(["browser", "المتصفح"])] },
};
/** An iPad calls itself a Mac; no Mac has a touch screen. */
const mine = (): Device | null => {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua) ? "iphone" : /iPad|Macintosh/.test(ua) && navigator.maxTouchPoints > 0 ? "ipad" : /huawei|honor|harmony/i.test(ua) ? "huawei" : /Android/.test(ua) ? "android" : null;
};

const Lines = ({ x, y, w, n }: { x: number; y: number; w: number; n: number }) => <>{Array.from({ length: n }, (_, i) => <rect key={i} x={x} y={y + i * 22} width={i % 3 === 2 ? w * 0.6 : w} height="8" rx="4" fill="#c9d1e3" />)}</>;

/** A tablet lying on its side; the others are phones. */
const wide = (device: Device) => device === "ipad" || device === "huawei";
/** What a step shows on the glass, and where to press on it. */
function screen(device: Device, shot: Shot) {
  const pad = wide(device), /* only Android is drawn from the first step; the others have photos until the icon */ low = device === "iphone", W = pad ? 640 : 280, mid = W / 2;
  const barY = low ? 370 : 18, by = barY + 26, bx = W - 42;
  const mw = 228, mx = W - mw - 24, my = low ? 200 : 76, row = my + 116; // the menu and its last line
  const dw = 232, dx = mid - dw / 2, dy = 110;
  const press: [number, number] | undefined = shot.photo ? shot.photo.press : shot.at === "bar" ? [bx, by] : shot.at === "menu" ? [mx + mw - 34, row + 17] : shot.at === "window" ? [dx + dw - 46, dy + 158] : shot.at === "home" ? [mid, 204] : undefined;
  return { press, view: <>
        {shot.photo && <image href={`./guide/${shot.photo.src}.webp`} x="18" y="18" width={W - 36} height="404" />}
        {!shot.photo && shot.at !== "home" && shot.at !== "app" && <>
          <rect x="18" y="18" width={W - 36} height="404" fill="#f7f8fc" /><Lines x={44} y={low ? 60 : 110} w={W - 88} n={13} />
          <rect x="18" y={barY} width={W - 36} height="52" fill="#e8ebf3" />
          <rect x="32" y={barY + 12} width={W - 104} height="28" rx="14" fill="#fff" /><text x={32 + (W - 104) / 2} y={barY + 31} textAnchor="middle" fontSize="13" fill="#39435c">medquest-rebirth</text>
          {[-7, 0, 7].map((d) => <circle key={d} cx={bx + (low ? d : 0)} cy={by + (low ? 0 : d)} r="2.4" fill="#26304a" />)}
        </>}
        {!shot.photo && shot.at === "menu" && <g className="home-pop">
          <rect x={mx} y={my} width={mw} height="158" rx="16" fill="#fff" stroke="#c4cbdc" />
          {[150, 110, 130].map((w, i) => <rect key={w} x={mx + 20} y={my + 22 + i * 32} width={w} height="9" rx="4.5" fill="#d5dbe8" />)}
          <rect className="home-hot" x={mx + 8} y={row} width={mw - 16} height="34" rx="9" fill="#0a7aff" fillOpacity=".18" />
          <text x={mx + 20} y={row + 22} fontSize={shot.pick!.length > 20 ? 13 : 15} fontWeight="700" fill="#101828">{shot.pick}</text>
        </g>}
        {!shot.photo && shot.at === "window" && <>
          <rect x="18" y="18" width={W - 36} height="404" fill="#0b0f1a" fillOpacity=".45" />
          <g className="home-pop">
            <rect x={dx} y={dy} width={dw} height="196" rx="20" fill="#fff" />
            <text x={dx + 18} y={dy + 31} fontSize="14" fontWeight="700" fill="#101828">Install app</text>
            <image href="./icon-192.png" x={dx + 18} y={dy + 52} width="52" height="52" /><text x={dx + 84} y={dy + 84} fontSize="16" fill="#101828">MEDQUEST</text>
            <text x={dx + dw - 18} y={dy + 163} textAnchor="end" fontSize="15" fontWeight="700" fill="#0a7aff">{shot.pick}</text>
          </g>
        </>}
        {shot.at === "home" && <>
          <rect x="18" y="18" width={W - 36} height="404" fill="#27406f" /><circle cx={W - 80} cy="90" r={pad ? 190 : 130} fill="#4a6fb0" fillOpacity=".5" /><circle cx="60" cy="400" r={pad ? 180 : 120} fill="#6b4fa8" fillOpacity=".45" />
          {[168, 278].flatMap((y) => (pad ? [-200, -100, 0, 100, 200] : [-76, 0, 76]).filter((d) => d || y > 168).map((d) => <rect key={y + d} x={mid + d - 26} y={y} width="52" height="52" rx="13" fill="#fff" fillOpacity=".28" />))}
          <g className="home-icon"><image href="./icon-192.png" x={mid - 32} y="162" width="64" height="64" /><text x={mid} y="246" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">MEDQUEST</text>{device === "huawei" && <><rect x={mid - 36} y="206" width="22" height="22" rx="6" fill="#2f6bf0" /><path d={`M${mid - 23} 210l-7 8h4l-1 6 7-8h-4z`} fill="#fff" /></>}</g>
        </>}
        {shot.at === "app" && <g className="home-open">
          <rect x="18" y="18" width={W - 36} height="404" fill="#0f1830" /><rect x="18" y="18" width={W - 36} height="42" fill="#17233f" />
          {(pad ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3]).map((i) => <rect key={i} x={(pad ? 210 : 40) + i * 38} y="29" width="22" height="20" rx="6" fill={i ? "#33456f" : "#5b7cff"} />)}
          <rect x={pad ? 60 : 30} y="74" width={W - (pad ? 120 : 60)} height="360" fill="#fff" /><rect x={pad ? 150 : 46} y="96" width={pad ? 210 : 130} height="16" rx="6" fill="#18233d" /><Lines x={pad ? 150 : 46} y={138} w={pad ? 340 : W - 92} n={12} />
          <rect className="home-hot" x={W - 64} y="27" width="28" height="24" rx="7" fill="#7c5cff" /><path d={`M${W - 44} 33l-5 5m0-4v4h4M${W - 56} 45l5-5m0 4v-4h-4`} fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        </g>}
  </> };
}

/** The device: each step fades in over the last one and comes closer to its button, while the hand glides there from the last button and presses. */
function Scene({ device, step, prev }: { device: Device; step: number; prev: number | null }) {
  const { shots } = devices[device], pad = wide(device), W = pad ? 640 : 280;
  const rest: [number, number] = [W / 2, 380], to = screen(device, shots[step]).press, from = (prev !== null && screen(device, shots[prev]).press) || rest;
  const at = to ?? from; // the last step has nothing to press: the hand leaves from where it is
  return (
    <svg className={"home-scene" + (pad ? "" : " phone")} viewBox={`0 0 ${W} 440`} direction="ltr" data-own role="img" aria-label={say(shots[step].text)}>
      <rect x="4" y="4" width={W - 8} height="432" rx="30" fill="#0b0f1a" stroke="#5b6784" strokeWidth="3" />
      <clipPath id={"home-" + device}><rect x="18" y="18" width={W - 36} height="404" rx="18" /></clipPath>
      <g clipPath={`url(#home-${device})`}>
        {(prev === null ? [step] : [prev, step]).map((i) => {
          const { press, view } = screen(device, shots[i]);
          return <g key={i} className={"home-layer" + (shots[i].at === "app" ? " app" : "")}><g className={press && "home-near"} style={press && { transformOrigin: `${press[0]}px ${press[1]}px`, "--near": !pad ? (shots[i].photo ? 1.08 : 1.15) : shots[i].at === "window" ? 1.35 : 1.7 } as CSSProperties}>{view}</g></g>;
        })}
        <g key={step} className={"home-hand" + (to ? "" : " gone")} style={{ "--x": at[0] + "px", "--y": at[1] + "px", "--fx": from[0] + "px", "--fy": from[1] + "px" } as CSSProperties}><g>
          <circle className="home-ring" r="17" /><circle className="home-ring two" r="17" />
          <g className="home-press"><circle className="home-dot" r="11" /><Pointer x="-12" y="-3" width="36" height="36" /></g>
        </g></g>
      </g>
    </svg>
  );
}

/** The steps for the student's own device, played by themselves. `list` writes every step beside the picture; without it only the one shown. */
export function HomeSteps({ list }: { list?: true }) {
  const [device, setDevice] = useState<Device>(() => mine() ?? "ipad"), [{ step, prev }, setAt] = useState<{ step: number; prev: number | null }>({ step: 0, prev: null }), [playing, setPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const { shots, note } = devices[device];
  const show = (n: number) => { if (n !== step) setAt({ step: n, prev: step }); };
  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => show((step + 1) % shots.length), 5200);
    return () => clearTimeout(id);
  }, [playing, step, shots]);
  const go = (n: number) => { setPlaying(false); show(n); };
  const text = { play: say(playing ? ["Pause", "وقّف"] : ["Play", "شغّل"]), back: say(["Previous step", "الخطوة اللي قبلها"]), next: say(["Next step", "الخطوة اللي بعدها"]) };
  return (
    <div className={"home-body" + (list ? " list" : "")}>
      <div className="home-devices" role="group" aria-label={say(["Your device", "جهازك"])}>{(Object.keys(devices) as Device[]).map((d) => <button key={d} aria-pressed={d === device} onClick={() => { setDevice(d); setAt({ step: 0, prev: null }); }}>{say(devices[d].name)}</button>)}</div>
      <div className="home-show">
        <Scene key={device} device={device} step={step} prev={prev} />
        <div className="home-keys">
          <button aria-label={text.back} title={text.back} disabled={!step} onClick={() => go(step - 1)}><ChevronLeft /></button>
          <button aria-label={text.play} title={text.play} onClick={() => setPlaying(!playing)}>{playing ? <Pause /> : <Play />}</button>
          <button aria-label={text.next} title={text.next} disabled={step === shots.length - 1} onClick={() => go(step + 1)}><ChevronRight /></button>
        </div>
      </div>
      {list ? <ol>{shots.map((s, i) => <li key={s.text[0]}><button aria-current={i === step ? "step" : undefined} onClick={() => go(i)}><b>{i + 1}</b><span>{say(s.text)}</span></button></li>)}</ol>
        : <p className="home-line"><b>{step + 1}</b><span>{say(shots[step].text)}</span></p>}
      <p className="home-note">{say(note)}</p>
    </div>
  );
}

/** The Guide's section: open by itself on the devices it is for. */
export function HomeScreen() {
  const [open, setOpen] = useState(() => !!mine());
  return (
    <details className="home-how" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary><Smartphone /><span><b>{say(["MEDQUEST as an app on your phone or iPad", "MEDQUEST زي التطبيق على الموبايل والآيباد"])}</b><span>{say(["Hide the browser's bars: put the site on your Home Screen.", "اخفي شريط المتصفح: حط الموقع على الشاشة الرئيسية."])}</span></span><ChevronDown /></summary>
      {open && <HomeSteps list />}
    </details>
  );
}
