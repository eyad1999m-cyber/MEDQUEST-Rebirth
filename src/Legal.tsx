import { useEffect, useState, type ReactNode } from "react";
import { getLang } from "./i18n";
import { whatsapp } from "./feedback";

export const legalHashes = ["#privacy-policy", "#terms", "#delete-my-data"];
const updated = "2026-12-22";

type Doc = { title: string; body: ReactNode };
const en: Record<string, Doc> = {
  "#privacy-policy": { title: "Privacy Policy", body: <>
    <p>MEDQUEST is a medical study app. This page says what we keep about you and why. Last updated {updated}.</p>
    <h2>What we collect</h2>
    <ul>
      <li>Account: your email, a hashed password (we never see it) or your Google sign-in, your name, academic year, university and specialization if you fill them in.</li>
      <li>Study data: your student number, level, XP, study time, answers and achievements. These show on your student card and, if you allow it in Friends › Privacy, on friends and leaderboards.</li>
      <li>Feedback: the stars and note you send.</li>
      <li>On your device only: books, notes, flashcards and settings are stored in your browser and are not uploaded.</li>
    </ul>
    <h2>What we do not do</h2>
    <ul><li>No ads, no tracking cookies, no selling or sharing your data. MEDQUEST uses browser storage only to keep you signed in and remember your settings.</li></ul>
    <h2>Who processes it</h2>
    <ul>
      <li>Supabase (database and sign-in, Frankfurt, EU).</li>
      <li>Cloudflare (hosting).</li>
      <li>Google Gemini: when you ask Professor AI, the text you send is processed by Google to answer you. If you record a recitation to be checked, Google processes the recording too, and MEDQUEST does not keep it. Do not send personal or patient information.</li>
    </ul>
    <h2>Your choices</h2>
    <p>You can hide yourself in Friends › Privacy, delete the data on this device, or ask us to delete your account. See <a href="#delete-my-data">Delete my data</a>.</p>
    <h2>Children</h2>
    <p>MEDQUEST is for university students. Please do not sign up if you are under 13. Under 18, use it with a parent or guardian's permission.</p>
    <h2>Contact</h2>
    <p><a href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp +20 155 826 0043</a></p>
  </> },
  "#terms": { title: "Terms of Service", body: <>
    <p>By using MEDQUEST you agree to these terms. Last updated {updated}.</p>
    <ul>
      <li>MEDQUEST is a study tool. It is not medical advice and must not be used to treat real patients. Patients, cases and rewards in the app are simulated.</li>
      <li>Professor AI can make mistakes. Check important facts against your books and teachers.</li>
      <li>Coins, pills and drinks are virtual items with no cash value. Nothing in the app is sold for money.</li>
      <li>Be fair: no cheating the leaderboards, no abusing other students, no attempts to break or probe the app.</li>
      <li>Only upload books and files you are allowed to use. Files you add stay in your browser.</li>
      <li>We may change or stop features, and may remove accounts that break these terms.</li>
      <li>The service is provided as is, without guarantees. Keep your own copy of anything important.</li>
    </ul>
    <p>Questions? <a href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp +20 155 826 0043</a></p>
  </> },
  "#delete-my-data": { title: "Delete my data", body: <DeleteData lang="en" /> },
};
const ar: Record<string, Doc> = {
  "#privacy-policy": { title: "سياسة الخصوصية", body: <>
    <p>MEDQUEST تطبيق مذاكرة طبية. الصفحة دي بتقولك إيه اللي بنحتفظ بيه عنك وليه. آخر تحديث ٢٢ ديسمبر ٢٠٢٦.</p>
    <h2>اللي بنجمعه</h2>
    <ul>
      <li>الحساب: إيميلك، وكلمة السر متشفرة (مابنشوفهاش) أو دخولك بـ Google، واسمك وسنتك الدراسية وجامعتك وتخصصك لو كتبتهم.</li>
      <li>بيانات المذاكرة: رقم الطالب والمستوى والـ XP ووقت المذاكرة والإجابات والإنجازات. بتظهر على بطاقتك، ولو سمحت في الأصدقاء › الخصوصية بتظهر لأصدقائك وفي الترتيب.</li>
      <li>التقييم: النجوم والملاحظة اللي بتبعتها.</li>
      <li>على جهازك بس: الكتب والملاحظات والبطاقات والإعدادات متخزنة في متصفحك ومابتترفعش.</li>
    </ul>
    <h2>اللي مابنعملوش</h2>
    <ul><li>مفيش إعلانات ولا كوكيز تتبع ولا بيع أو مشاركة لبياناتك. MEDQUEST بتستخدم تخزين المتصفح بس علشان تفضل مسجل دخول وتفتكر إعداداتك.</li></ul>
    <h2>مين بيعالجها</h2>
    <ul>
      <li>Supabase (قاعدة البيانات وتسجيل الدخول، فرانكفورت، أوروبا).</li>
      <li>Cloudflare (الاستضافة).</li>
      <li>Google Gemini: لما تسأل الأستاذ الذكي، النص اللي بتبعته بتعالجه Google علشان يرد عليك. ولو سجلت تسميع علشان يتصحح، Google بتعالج التسجيل كمان، وMEDQUEST مش بيحتفظ بيه. ماتبعتش معلومات شخصية أو معلومات مرضى.</li>
    </ul>
    <h2>اختياراتك</h2>
    <p>تقدر تخفي نفسك من الأصدقاء › الخصوصية، أو تمسح البيانات على الجهاز، أو تطلب حذف حسابك. شوف <a href="#delete-my-data">احذف بياناتي</a>.</p>
    <h2>الأطفال</h2>
    <p>MEDQUEST لطلاب الجامعة. ماتسجلش لو سنك أقل من ١٣. تحت ١٨ استخدمه بإذن ولي الأمر.</p>
    <h2>التواصل</h2>
    <p><a href={whatsapp} target="_blank" rel="noopener noreferrer">واتساب 201558260043+</a></p>
  </> },
  "#terms": { title: "شروط الاستخدام", body: <>
    <p>باستخدامك MEDQUEST بتوافق على الشروط دي. آخر تحديث ٢٢ ديسمبر ٢٠٢٦.</p>
    <ul>
      <li>MEDQUEST أداة مذاكرة. مش نصيحة طبية ومينفعش تُستخدم لعلاج مرضى حقيقيين. المرضى والحالات والمكافآت في التطبيق محاكاة.</li>
      <li>الأستاذ الذكي ممكن يغلط. راجع المعلومات المهمة من كتبك ومدرسيك.</li>
      <li>الكوينز والحبوب والمشروبات عناصر افتراضية مالهاش قيمة نقدية. مفيش حاجة في التطبيق بتتباع بفلوس.</li>
      <li>العب بنزاهة: مفيش غش في الترتيب، ولا إساءة لطلاب تانيين، ولا محاولات لكسر التطبيق.</li>
      <li>ارفع بس الكتب والملفات المسموح لك تستخدمها. الملفات بتفضل في متصفحك.</li>
      <li>ممكن نغيّر أو نوقف ميزات، وممكن نحذف حسابات بتخالف الشروط.</li>
      <li>الخدمة بتتقدم كما هي من غير ضمانات. احتفظ بنسختك من أي حاجة مهمة.</li>
    </ul>
    <p>عندك سؤال؟ <a href={whatsapp} target="_blank" rel="noopener noreferrer">واتساب 201558260043+</a></p>
  </> },
  "#delete-my-data": { title: "احذف بياناتي", body: <DeleteData lang="ar" /> },
};

// Wipes this browser's MEDQUEST data (the account on the server is deleted on request).
export function clearLocalData() {
  Object.keys(localStorage).filter((k) => k.startsWith("medquest.")).forEach((k) => localStorage.removeItem(k));
  indexedDB.databases?.().then((dbs) => dbs.forEach((d) => d.name && indexedDB.deleteDatabase(d.name))).catch(() => {});
}

function DeleteData({ lang }: { lang: "en" | "ar" }) {
  const [done, setDone] = useState(false), a = lang === "ar";
  return <>
    <p>{a ? "عندك اتنين اختيارات:" : "You have two options:"}</p>
    <h2>{a ? "١. على الجهاز ده" : "1. On this device"}</h2>
    <p>{a ? "بيمسح الكتب والبطاقات والملاحظات والإعدادات والتقدم المحفوظ في المتصفح ده. حسابك على السيرفر بيفضل." : "Removes the books, cards, notes, settings and progress saved in this browser. Your server account stays."}</p>
    {done ? <p role="status"><b>{a ? "اتمسح. حدّث الصفحة." : "Deleted. Reload the page."}</b></p>
      : <button className="action delete" onClick={() => { if (confirm(a ? "تمسح كل بيانات MEDQUEST على الجهاز ده؟ مينفعش تتراجع." : "Delete all MEDQUEST data on this device? This cannot be undone.")) { clearLocalData(); setDone(true); } }}>{a ? "احذف بيانات الجهاز" : "Delete data on this device"}</button>}
    <h2>{a ? "٢. حسابك على السيرفر" : "2. Your account on the server"}</h2>
    <p>{a ? "ابعتلنا على واتساب من نفس رقمك واكتب إيميل حسابك، وهنحذف الحساب وبياناته (البطاقة والإحصائيات والتقييمات)." : "Message us on WhatsApp with the email of your account and we will delete the account and its data (card, statistics and feedback)."}</p>
    <a className="action delete" href={whatsapp + "?text=" + encodeURIComponent(a ? "عايز أحذف حسابي في MEDQUEST. الإيميل: " : "I want to delete my MEDQUEST account. My email: ")} target="_blank" rel="noopener noreferrer">{a ? "اطلب حذف الحساب" : "Request account deletion"}</a>
  </>;
}

export function Legal({ hash }: { hash: string }) {
  const doc = (getLang() === "ar" ? ar : en)[hash];
  useEffect(() => { document.title = doc.title + " · MEDQUEST"; return () => { document.title = "MEDQUEST"; }; }, [doc.title]);
  return (
    <main className="legal">
      <a className="legal-back" href="#dashboard">← {getLang() === "ar" ? "رجوع" : "Back"}</a>
      <h1>{doc.title}</h1>
      {doc.body}
      <nav className="legal-links">
        {legalHashes.map((h) => <a key={h} href={h}>{(getLang() === "ar" ? ar : en)[h].title}</a>)}
      </nav>
    </main>
  );
}

// Shows the legal pages (also to signed-out visitors) and the app for every other address.
export function LegalGate({ children }: { children: ReactNode }) {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => setHash(location.hash); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  return legalHashes.includes(hash) ? <Legal hash={hash} /> : <>{children}</>;
}
