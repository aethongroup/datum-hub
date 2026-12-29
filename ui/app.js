'use strict';
const S = { lang: 'en', side: null, feed: null, error: null, installed: {}, busy: {}, theme: 'night',
  platform: (window.hub && window.hub.platform) || 'desktop' };

const T = {
  en: {
    dir: 'ltr',
    q: 'What are you on?',
    computer: 'Computer', mobile: 'Mobile',
    programs: n => n + (n === 1 ? ' program' : ' programs'),
    foot: 'every program at its newest live build',
    choose: 'choose a program',
    back: 'Catalogue', close: 'close',
    reading: 'reading the feed', ready: 'feed read', failed: 'cannot read the feed',
    live: 'Live', draft: 'Draft', draftWhy: 'built, not on the company site yet', none: 'Not published yet', unread: 'could not read the feed',
    feedUnread: 'the feed could not be read - a version is missing here, but the program still opens',
    opening: 'opening the program\u2019s page', pageNotLoaded: 'the program\u2019s page has not loaded - it may be down, or this connection cannot reach it',
    noBuild: 'nothing published yet', noPhoneBuild: 'no phone build yet', noDesktopBuild: 'no desktop build yet',
    webOnly: 'web build only', webOnlyChip: 'web only', forThisComputer: 'build for this computer', noBuildForThisComputer: 'no build for this computer',
    download: 'download',
    open: 'Open',
    installed: 'installed', liveVer: 'live',
    run: 'Run', update: 'Update to', install: 'Install', web: 'web',
    // staleGone is the reason, in a sentence, and it stays a sentence: a shorter card draws staleShort and puts
    // the sentence behind it. Losing the reason is what makes a warning read like a shrug.
    staleWas: 'was', staleGone: 'the program is not there any more - installing again repairs it',
    staleShort: 'not on this machine',
    unknownVer: 'version unreadable', stale: 'was installed, no longer on this machine',
    // On a phone the card sits beside a frame that IS running this program's web build, so the line says which
    // build does not run here rather than claiming the program cannot run on this phone at all.
    computerProgram: 'the computer build does not run on this phone',
    computerProgramWeb: 'a computer program',
    openWeb: 'open the live web build',
    openWebPhone: 'open the web build',
    phoneBuildHere: 'phone build - open this page on the phone to install it',
    saved: 'saved', downloading: 'downloading', done: 'done',
    inProgress: 'in progress',
    registry: 'registry', bundled: 'bundled copy', remote: 'from the repo',
    noneFor: 'nothing published for this side yet',
    appInfo: 'App info', version: 'version', build: 'build', packageId: 'package', thisBuild: 'this build',
    source: 'made from', publishedBy: 'published by',
    openIt: 'open it', opensOwnWindow: 'opens in its own window',
    offline: 'offline - this is what the hub last read; a program needs the network to open',
    needsNet: 'a program opens from its live build, so it needs the network each time it opens',
    privacy: 'Privacy',
    terms: 'Terms',
    what: 'what it is', whatText: 'every DATUM program at its newest live build, in one program',
    programsCount: 'programs', withWeb: 'with a live web build', withPhone: 'with a phone build', withDesktop: 'with a computer build',
    unknown: 'not readable here', couldNotRead: 'could not read', didNotAnswer: 'did not answer',
    // TWO FACTS, TWO WORDS. `fetchedAt` is when the app assembled the copy it is showing, and `staleAt` is
    // when the data behind it was last actually read from the network. On 2026-12-21 the installed 1.1.22
    // printed both as "feed read"/"last read" in one frame - the header said 04:26 PM and the banner under
    // it said 03:52 PM - and a person reading that has no way to tell which number is which.
    copyTaken: t => 'copy taken ' + t,
    triedAt: t => 'last tried ' + t,
    lastRead: t => 'copy taken ' + t + ', could not refresh',
    staleFeed: t => 'the live feed could not be read · this is the copy taken ' + t,
    more: n => 'and ' + n + ' more', credits: 'made by', opens: 'opens',
    upChecking: 'checking for a newer build', upDownloading: 'downloading', upUpdateNow: 'update now',
    upRestarting: 'restarting into', upCurrent: 'this is the newest build',
    upNoBridge: 'this build carries no updater bridge, so it cannot check for one',
    upFailed: 'the update check failed', upNoRelease: 'no release is published for this build yet',
    upOffline: 'the update check could not reach the network',
    upNoChecksum: 'that release carries no checksum, so nothing was downloaded',
    upBadChecksum: 'the download did not match its checksum, so it was deleted',
    upInstaller: 'the installer is open - finish it and the hub comes back as the new build',
    upAvailable: 'is available', upGet: 'get it',
    upGetComputer: 'download for this computer',
    upWebDoor: 'this page always serves the newest build; the program itself is a download',
    upOsPrompt: 'Android asks you to confirm the install - a side-loaded app cannot skip that step',
    upWeb: 'this page is always the newest build; there is nothing to install',
    upUnknown: 'the newest version could not be read',
    noRelease: 'no release published for this build yet',
    lang: 'العربية'
  },
  ar: {
    dir: 'rtl',
    q: 'تفتح منين؟',
    computer: 'كمبيوتر', mobile: 'موبايل',
    programs: n => n + ' برنامج',
    foot: 'كل برنامج بآخر نسخة لايف',
    choose: 'اختر برنامج',
    back: 'البرامج', close: 'اقفل',
    reading: 'بيقرا الفيد', ready: 'الفيد اتقرا', failed: 'مش قادر يقرا الفيد',
    live: 'لايف', draft: 'مسودة', draftWhy: 'مبني، لسه مش على موقع الشركة', none: 'لسه متنشرش', unread: 'مش قادر يقرا الفيد',
    feedUnread: 'الفيد مقروءش - النسخة ناقصة هنا، بس البرنامج بيفتح عادي',
    opening: 'بيفتح صفحة البرنامج', pageNotLoaded: 'صفحة البرنامج مفتحتش - يا إما واقعة، يا إما الاتصال مش واصلها',
    noBuild: 'لسه مفيش حاجة متنشرة', noPhoneBuild: 'مفيش نسخة موبايل لسه', noDesktopBuild: 'مفيش نسخة كمبيوتر لسه',
    webOnly: 'نسخة ويب بس', webOnlyChip: 'ويب بس', forThisComputer: 'نسخة الكمبيوتر دا', noBuildForThisComputer: 'مفيش نسخة للكمبيوتر دا',
    download: 'تحميل',
    open: 'افتح',
    installed: 'المتسطب', liveVer: 'اللايف',
    run: 'شغّل', update: 'حدّث لـ', install: 'سطّب', web: 'ويب',
    staleWas: 'كان', staleGone: 'البرنامج مش موجود خلاص - التنزيل تاني بيصلّحه',
    staleShort: 'مش على الجهاز',
    unknownVer: 'النسخة مش مقروءة', stale: 'كان متسطب، مش موجود على الجهاز',
    computerProgram: 'نسخة الكمبيوتر مش بتشتغل على الموبايل',
    computerProgramWeb: 'برنامج كمبيوتر',
    openWeb: 'افتح نسخة الويب',
    openWebPhone: 'افتح نسخة الويب',
    phoneBuildHere: 'نسخة الموبايل - افتح الصفحة دي على الموبايل عشان تسطبها',
    saved: 'اتحفظ', downloading: 'بينزل', done: 'خلص',
    inProgress: 'قيد التنفيذ',
    registry: 'السجل', bundled: 'نسخة جوه البرنامج', remote: 'من الريبو',
    noneFor: 'مفيش حاجة متنشرة للناحية دي',
    appInfo: 'معلومات التطبيق', version: 'النسخة', build: 'البناء', packageId: 'الباكدج', thisBuild: 'البناء دا',
    source: 'اتعمل من', publishedBy: 'اتنشر بـ',
    openIt: 'افتحه', opensOwnWindow: 'بيفتح في نافذته',
    offline: 'مش متصل - دا آخر حاجة الهب قراها؛ والبرنامج محتاج نت عشان يفتح',
    needsNet: 'البرنامج بيفتح من نسخته اللايف، فمحتاج نت كل مرة يفتح فيها',
    privacy: 'الخصوصية',
    terms: 'الشروط',
    what: 'بيعمل ايه', whatText: 'كل برامج DATUM بآخر نسخة لايف، في برنامج واحد',
    programsCount: 'برنامج', withWeb: 'لهم نسخة ويب لايف', withPhone: 'لهم نسخة موبايل', withDesktop: 'لهم نسخة كمبيوتر',
    unknown: 'مش مقروء من هنا', couldNotRead: 'مش قادر يقرا', didNotAnswer: 'مردّش',
    copyTaken: t => 'النسخة متاخدة ' + t,
    triedAt: t => 'آخر محاولة ' + t,
    lastRead: t => 'النسخة متاخدة ' + t + '، ومش قادر يحدّث',
    staleFeed: t => 'الفيد المباشر مقروءش · دي النسخة المتاخدة ' + t,
    more: n => 'و' + n + ' كمان', credits: 'من', opens: 'بيفتح',
    upChecking: 'بيدور على نسخة أحدث', upDownloading: 'بينزّل', upUpdateNow: 'حدّث دلوقتي',
    upRestarting: 'بيعيد التشغيل على', upCurrent: 'دي أحدث نسخة',
    upNoBridge: 'البناء ده مش فيه جسر تحديث، فمش قادر يدور على واحد',
    upFailed: 'فحص التحديث فشل', upNoRelease: 'لسه مفيش ريلز متنشر للبناء دا',
    upOffline: 'فحص التحديث مش قادر يوصل للنت',
    upNoChecksum: 'النسخة دي مفيش معاها checksum، فمحصلش تحميل',
    upBadChecksum: 'التحميل مش مطابق للـ checksum، فاتمسح',
    upInstaller: 'المسطّب مفتوح - كمّله والهب هيرجع بالنسخة الجديدة',
    upAvailable: 'متاحة', upGet: 'هاتها',
    upGetComputer: 'نزّل نسخة الكمبيوتر دا',
    upWebDoor: 'الصفحة دي دايمًا آخر نسخة؛ البرنامج نفسه بيتنزّل',
    upOsPrompt: 'أندرويد هيسألك تأكد التسطيب - تطبيق مش من المتجر مش قادر يتخطى الخطوة دي',
    upWeb: 'الصفحة دي دايمًا آخر نسخة؛ مفيش حاجة تتسطب',
    upUnknown: 'مش قادر يقرا آخر نسخة',
    noRelease: 'لسه مفيش ريلز متنشر للبناء دا',
    lang: 'English'
  }
};
const t = () => T[S.lang];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Which computer this page is open on, so the card can offer that one instead of asking.
// A phone is a phone by its user agent, and also when it is narrow and touch-driven: a browser that
// reports a desktop agent at 389px is still a phone to the person holding it. One copy, because the version
// line and the controls have to agree about which machine they are talking to - when they did not, a card
// showed the phone build's number above a button offering the computer build's, with nothing saying which
// was which.
function onAPhone() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '')
    || ((navigator.maxTouchPoints || 0) > 0 && window.matchMedia('(max-width: 820px)').matches);
}

function onAComputerWeb() {
  return S.platform === 'web' && !onAPhone();
}

function thisComputer() {
  const ua = navigator.userAgent || '';
  if (/Windows/i.test(ua)) return 'windows';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'macos';
  if (/Linux|X11/i.test(ua)) return 'linux';
  return null;
}

// The hub's own installer for the machine reading this page. The page cannot replace itself - that is
// still true - but the release this page names publishes a file this computer can run, and a door to it
// is not a layout change: it is the difference between a dead end and a download.
function hubInstaller() {
  const os = thisComputer();
  const hub = (S.feed && S.feed.hub) || {};
  const files = (hub.files && hub.files[os]) || [];
  const prefs = (window.FeedCore && window.FeedCore.PREF && window.FeedCore.PREF[os]) || [];
  for (const exts of prefs) {
    const hit = files.find(f => exts.some(e => String(f.name).toLowerCase().endsWith(e)));
    if (hit) return hit;
  }
  return files[0] || null;
}
const monogram = name => name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase();
const fmtDate = iso => { if (!iso) return ''; const d = new Date(iso); return d.toISOString().slice(0, 10); };
const fmtTime = iso => { if (!iso) return ''; const d = new Date(iso); return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };

// A screen this build does not carry must not stop the hub from starting: every label is set through
// this, and a missing one is a label with nowhere to go, not a crash on load.
function setText(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }

// ---- The theme: day or night, remembered, and drawn on <body> so the palette is one attribute.
// He requires a real light theme and a real dark one in every program, so the hub carries both rather
// than one palette and a filter.
function paintTheme() {
  document.body.dataset.theme = S.theme;
  // The pill shows what pressing it gives you: a sun while the hub is dark, a moon while it is light.
  const sun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/></svg>';
  const moon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/></svg>';
  for (const id of ['theme-ws', 'theme-info']) {
    const b = document.getElementById(id);
    if (b) b.innerHTML = S.theme === 'day' ? moon : sun;
  }
}
function setTheme(next) {
  S.theme = next === 'day' ? 'day' : 'night';
  try { localStorage.setItem('hub.theme', S.theme); } catch (e) { /* no storage, this session only */ }
  paintTheme();
}

function applyLang() {
  document.documentElement.lang = S.lang;
  document.documentElement.dir = t().dir;
  const L = t();
  setText('entry-q', L.q);
  setText('pick-computer-label', L.computer);
  setText('pick-mobile-label', L.mobile);
  setText('entry-foot', L.foot);
  setText('back-label', L.back);
  setText('lang', L.lang);
  setText('info-label', L.appInfo);
  setText('info-title', L.appInfo);
  setText('info-back-label', L.close);
  if (S.side) setText('side-label', S.side === 'computer' ? L.computer : L.mobile);
  setText('lang-ws', L.lang);
  setText('ws-ph-title', L.choose);
  // A program can be open while the language changes. The row the hub draws over it is hub chrome, so it has to
  // change with the rest of the hub - otherwise the only word left in the old language is the way out of the
  // program, which is the one word a person needs to read.
  if (S.program) {
    setText('program-back-label', L.close);
    setText('program-open-label', L.openIt);
    const own = document.getElementById('program-own');
    if (own && !own.classList.contains('hidden')) {
      own.innerHTML = `<div class="own-name">${esc(S.program.name || '')}</div><div class="own-line">${esc(L.opensOwnWindow)}</div>`;
    }
  }
  paintCounts();
  if (S.feed) renderCatalogue();
}

function paintCounts() {
  const L = t();
  if (!S.feed) {
    setText('count-computer', '');
    setText('count-mobile', '');
    return;
  }
  // The number under each side counts the cards that side draws, from the same list the grid renders.
  // It used to count the products with a build for that side, which said "11 programs" above a grid of
  // fourteen - a number next to a grid reads as a count of the grid, so it is one now.
  const list = sideProducts();
  setText('count-computer', L.programs(list.length));
  setText('count-mobile', L.programs(list.length));
}

async function loadFeed(force) {
  const L = t();
  setFeedState('', L.reading);
  const res = await window.hub.loadFeed(!!force);
  if (!res.ok) {
    S.error = res.error;
    setFeedState('bad', L.failed);
    return;
  }
  S.feed = res.data;
  S.error = null;
  const bad = (res.data.errors || []).length;
  // The header names the data's own time. Showing fetchedAt here made the header say "feed read · 04:26 PM"
  // over a banner that said the copy was taken at 03:52 PM, which is the same frame stating two times for one
  // fact. When the read is fresh the two are the same moment and nothing changes.
  setFeedState(bad ? 'warn' : 'ok', (bad ? L.failed : L.ready) + ' · ' + fmtTime(res.data.staleAt || res.data.fetchedAt));
  paintCounts();
  if (S.side) {
    // The first program of this side opens by itself, whenever the feed lands. A workspace that opens
    // on an empty frame with a full rail beside it is a workspace that looks broken at the one moment
    // a person is deciding whether it works.
    const first = sideProducts()[0];
    if (first && !S.selected) { S.selected = first.id; renderCatalogue(); openProgram(first, urlFor(first, S.side)); }
    else renderCatalogue();
  }
}

function setFeedState(kind, text) {
  const dot = document.getElementById('feed-dot');
  if (dot) dot.className = 'dot' + (kind ? ' ' + kind : '');
  setText('feed-text', text);
}

// A feed that came back with a source missing cannot say a program is not published: absence of data
// is not absence of the program. When any source failed, a card with no build says exactly that, and
// carries no chip, because a chip is a fact from the feed.
function feedIncomplete() {
  return !!((S.feed && S.feed.errors) || []).length;
}

function statusOf(p) {
  if (!p.newest && feedIncomplete()) return { key: '', cls: '' };
  // A web build that is live is published: the chip says what this program actually has.
  if (!p.newest) return p.web ? { key: 'webOnlyChip', cls: 'none' } : { key: 'none', cls: 'none' };
  return p.site ? { key: 'live', cls: 'live' } : { key: 'draft', cls: 'draft' };
}

function versionLine(p, side) {
  const L = t();
  const b = side === 'computer' ? p.desktop : p.mobile;
  const st = S.installed[p.id] || {};
  if (!b) {
    // One fact, or two facts that can both be true - never a card arguing with itself.
    const other = side === 'computer' ? p.mobile : p.desktop;
    const missing = side === 'computer' ? L.noDesktopBuild : L.noPhoneBuild;
    if (other) {
      // On the mobile side a computer build is not a warning: it is what the program has, and the absent
      // Install control is already the statement that there is no phone build.
      if (side === 'mobile') return `<span class="small">${esc(L.computer)} ${esc(L.build)}</span> <b class="num">${esc(other.version)}</b>`;
      return `<span class="warnline">${esc(L.noDesktopBuild)}</span> · ${esc(L.mobile)} <b class="num">${esc(other.version)}</b>`;
    }
    // A program with only a web build says so once: the chip carries it, so this line stays empty.
    if (p.web) return '';
    // Not "nothing published": the feed came back short, so what is missing is the reading, not the program.
    // The note above the list already says the feed could not be read; saying it again in fourteen rows in
    // orange is the same fact fourteen times, so the row keeps quiet and carries no fact at all.
    if (feedIncomplete()) return '';
    return `<span class="warnline">${esc(L.noBuild)}</span>`;
  }
  const live = `<b class="num">${esc(b.version)}</b> · <span class="num">${esc(fmtDate(b.published_at))}</span>`;
  // A record that outlived its files: say what it was, and that the program is gone. Not "not installed" -
  // that is the sentence for a machine that never had it, and it would hide a failed uninstall.
  if (side === 'computer' && st.stale) {
    // A stale record with no version to quote - a .desktop entry carries none - must not read "was ·", so the
    // sentence drops the word rather than leaving a hole where a number should be.
    const head = st.was ? `${esc(L.staleWas)} <b class="num">${esc(st.was)}</b> · ` : '';
    return `<span class="warnline">${head}${esc(L.staleGone)}</span>`;
  }
  if (side === 'computer' && st.installed) {
    const iv = st.version ? `<b class="num">${esc(st.version)}</b>` : esc(L.unknownVer);
    const gap = st.version && st.version !== b.version ? ` <span class="gap">· ${esc(L.liveVer)} <span class="num">${esc(b.version)}</span></span>` : '';
    return `${esc(L.installed)} ${iv}${gap}`;
  }
  // No leading word. The card is drawn on a side - the catalogue's own header says Computer or Mobile -
  // so the number cannot be misread, and "live" in front of it was the thing that argued with it: a
  // Computer card read "live 2.2.55" while IDENT's live web build was 2.2.62 (measured 2026-12-17). A
  // label that needs a new key in every language to stop lying is the wrong label; dropping one word
  // costs nothing.
  // On a computer, the mobile side can show a phone build's number beside a button that offers the computer
  // build's. Two true numbers with nothing saying which is which reads as a download that is out of date, so
  // the line names its platform there and only there: on a phone the header already says Mobile.
  if (side === 'mobile') {
    const named = onAComputerWeb() ? `<span class="small">${esc(L.mobile)} ${esc(L.build)}</span> ` : '';
    return named + `<b class="num">${esc(b.version)}</b> · <span class="num">${esc(fmtDate(b.published_at))}</span>`;
  }
  return live;
}

function actionsFor(p, side) {
  const L = t();
  const b = side === 'computer' ? p.desktop : p.mobile;
  const st = S.installed[p.id] || {};
  const busy = S.busy[p.id];
  const out = [];
  const onPhone = S.platform === 'android';
  const onWeb = S.platform === 'web';
  // A phone is a phone by its user agent, and also when it is narrow and touch-driven: a browser that
  // reports a desktop agent at 389px is still a phone to the person holding it.
  const phoneUA = onAPhone();
  // The card's first control opens the program inside the hub. There is nothing to install first: the
  // hub carries the live build and shows it under its own bar. A download, where one exists, is the
  // quiet control beside it - the standalone app is still how a person gets the real thing on a phone,
  // but it is not what a card asks him to do.
  const open = p.web ? `<button class="btn" data-act="open" data-id="${p.id}">${esc(L.open)}</button>` : '';
  // Beside a primary control the way into the web build is plain: one accent per card, or the accent stops
  // meaning "this is the thing to press". Where it is the only control it keeps the accent, because then it
  // IS the card's action.
  const openQuiet = p.web ? `<button class="btn sub" data-act="open" data-id="${p.id}">${esc(L.openWeb)}</button>` : '';
  // On a phone a desktop program is not framed. A 390px-wide iframe showing a page built for a computer is
  // the hub pretending to be an operating system, and the card already says the program cannot run here - so
  // the button says what it does, opens the build full screen in this tab, and the browser's own back is the
  // way to the catalogue. Measured 2026-12-23: the framed IDENT drew a 181px column in the corner of a
  // 390x780 box.
  const visit = p.web ? `<button class="btn" data-act="visit" data-id="${p.id}">${esc(L.openWebPhone)}</button>` : '';
  // Where the program can be opened there is nothing to install, so a download is quiet. Where it
  // cannot be opened - no live web build - the download IS the card's action, and it stays the loud one.
  const get = (plat, label, primary) => `<button class="${primary ? 'btn' : 'btn sub'}" data-act="${plat === 'android' ? 'install' : 'download'}" data-id="${p.id}" data-plat="${plat}">${esc(label)}</button>`;
  // The row above already carries this program's build number. A control that prints it again is telling
  // him nothing: it says the word alone when the number is above it, and carries a number only when the
  // build it offers is not the one the row shows.
  const labelFor = (word, build, shown) =>
    (build && shown && build.version === shown.version) ? word : `${word} ${build.version}`;
  if (side === 'computer' && onWeb) {
    // The sentence names the device he is actually on. On a phone a computer program cannot run, so
    // the card offers the live build and nothing else.
    // The quiet control is the word Open, not the sentence "open the live web build": eleven rows saying
    // the same eleven words is wallpaper, and it made fourteen programs read as one row copied fourteen
    // times. What a row carries of its own is its build; what it offers is a control.
    const openQuiet = p.web ? `<button class="btn sub" data-act="open" data-id="${p.id}">${esc(L.open)}</button>` : '';
    // On a phone the way in is the branch's, not a frame: measured 2026-12-23, the framed IDENT drew a
    // 181px column inside a 390x780 box, so the button opens the build full screen in this tab and the
    // browser's own back is the way out. Kept from hub/site-flags on the merge of 2026-12-30.
    if (phoneUA) return `<span class="small">${esc(L.computerProgram)}</span>` + (p.web ? ` ${visit}` : '');
    const here = thisComputer();
    const pb = here ? p.builds[here] : null;
    // On the Computer side the computer program is what the card is for, so it is the loud control and
    // the live web build is the quiet one beside it. It used to be the other way round, which is why he
    // said "these are not computer applications": fourteen cards each leading with a website in a frame.
    if (pb) return `${get(here, labelFor(L.download, pb, p.desktop), true)}${p.web ? ` ${openQuiet}` : ''}`;
    // The orange line above already says there is no desktop build, and names the side that has one;
    // saying it again here in a second style is one fact stated twice on one card. What is new here is
    // a build that exists but not for this machine.
    if (!p.desktop) return p.web ? openQuiet : '';
    return `<span class="small">${esc(L.noBuildForThisComputer)}</span>${p.web ? ` ${openQuiet}` : ''}`;
  }
  if (side === 'mobile' && onWeb) {
    // The rule for every control on this card, so a later edit does not undo it: the version stays on the
    // control always, because that is the only place a person looks before pressing it, and a label saying
    // WHICH build it is appears only where two builds could be confused. Version always, label only where
    // there is a second thing to tell it apart from.
    const mb = p.mobile;
    // A computer cannot install an APK, so an Install button on this side is a door that opens onto an
    // apology. Where this machine has a build of the same program, that build is the door; where it has
    // none, the phone build is named as information and nothing is offered that cannot happen.
    const here = phoneUA ? null : thisComputer();
    const pb = here ? p.builds[here] : null;
    if (!phoneUA) {
      // Said once. The version line above already names the build this machine has, and the button
      // carries the version with it; the phone build gets no version here either, for the same reason.
      const parts = [];
      // "phone build - open this page on the phone to install it" used to be pushed into every row here.
      // It is a fact about the page, not about the program, so it is said once above the list.
      // The version line above is the phone build's. This button is not, so it says so - but only when there
      // is a phone build to be confused with: on a program with no phone build the line already says
      // "Computer build", and repeating it on the button would be one fact twice on one card.
      //
      // Where two builds share the card, the button carries its own date as well. Without it the smaller
      // number sat under the bigger one with nothing saying it was a separate release, and the card read as
      // a download that was out of date (measured 2026-12-17: IDENT 2.2.64 dated 12-17 over 2.2.55 with no
      // date). The date is the feed's own fact about that build, so it says which release this is without
      // claiming which is newer - EON and REDLINE publish the computer build ahead of the phone one.
      if (pb) {
        // The row already carries this program's own build and its date. The control says which build it
        // offers and nothing else: "download 1.0.155 · 2026-12-22 · build for this computer" printed the
        // same date twice and the same eleven words fourteen times down the page.
        // Where the two builds match, the control names the platform and no number: "Computer build 2.2.81"
        // under "Mobile build 2.2.81" was the same number twice. Where they differ, the number is the news.
        const label = mb
          ? (pb.version === mb.version ? `${L.computer} ${L.build}` : `${L.computer} ${L.build} ${pb.version}`)
          : labelFor(L.download, pb, p.mobile);
        parts.push(get(here, label, false));
      }
      if (p.web) parts.push(open);
      return parts.join(' ');
    }
    if (p.web) {
      return open + (mb ? ` ${get('android', labelFor(L.download, mb, p.mobile), false)}` : '');
    }
    // "nothing published yet" is a claim about the program, and it is false whenever the other side has a
    // build - the version line above already says which side is missing. STASH read "no desktop build yet ·
    // Mobile 1.1.5" with "nothing published yet" under it, which is a card contradicting itself in two
    // lines. So the sentence only appears when there is nothing at all to publish.
    if (!mb) return (feedIncomplete() || p.desktop) ? '' : `<span class="small">${esc(L.noBuild)}</span>`;
    return get('android', `${L.install} ${mb.version}`, true);
  }
  if (side === 'computer' && onPhone) {
    return `<span class="small">${esc(L.computerProgram)}</span>` + (p.web ? ` ${visit}` : '');
  }
  if (side === 'computer') {
    // Stale is a repair, not a launch: the record is there and the program it names is not, so Run would fail
    // after a press. Install again is the action that can work.
    if (st.stale && b) {
      out.push(get(b.platform, `${L.install} ${b.version}`, !p.web));
      if (p.web) out.push(openQuiet);
      return out.join(' ');
    }
    if (st.installed && b) {
      const newer = st.version && st.version !== b.version;
      out.push(newer
        ? `<button class="btn" data-act="install" data-id="${p.id}" data-plat="${b.platform}">${esc(L.update)} ${esc(b.version)}</button>`
        : `<button class="btn" data-act="run" data-id="${p.id}">${esc(L.run)}</button>`);
      if (newer) out.push(`<button class="btn sub" data-act="run" data-id="${p.id}">${esc(L.run)}</button>`);
      if (p.web) out.push(openQuiet);
    } else {
      if (p.web) out.push(b ? openQuiet : open);
      if (b) out.push(get(b.platform, `${L.download} ${b.version}`, !p.web));
      if (!b && !p.web && !p.mobile && !feedIncomplete()) out.push(`<span class="small">${esc(L.noBuild)}</span>`);
    }
  } else {
    if (p.web) out.push(b ? openQuiet : open);
    if (b) out.push(get('android', `${L.download} ${b.version}`, !p.web));
    if (!b && !p.web && !p.desktop && !feedIncomplete()) out.push(`<span class="small">${esc(L.noBuild)}</span>`);
  }
  if (busy) out.push(`<span class="small">${esc(busy)}</span>`);
  return out.join(' ');
}

function card(p, side) {
  const L = t();
  const s = statusOf(p);
  // The well is drawn whether or not there is a mark to put in it. A program with no icon, or one the
  // browser refused, used to shift its whole row left: IDENT's name started at the page margin while the
  // thirteen below it started past a picture, which made the first row read as a different kind of row.
  const icon = p.icon ? `<img class="icon" src="${esc(p.icon)}" alt="" />` : '<span class="icon"></span>';
  // LIVE on every row of a phone lane is a word with no information: live is the default there. The mark
  // stays where it tells him something - a draft, or a program with only a web build.
  const chip = s.key && !(side === 'mobile' && s.cls === 'live') ? `<span class="chip ${s.cls}">${esc(L[s.key])}</span>` : '';
  return `<article class="card" data-id="${p.id}">
    <div class="card-head">${icon}<span class="name">${esc(p.name)}</span>${chip}</div>
    ${s.key === 'draft' ? `<div class="draftwhy">${esc(L.draftWhy)}</div>` : ''}
    ${versionLine(p, side) ? `<div class="ver">${versionLine(p, side)}</div>` : ''}
    <div class="actions">${actionsFor(p, side)}</div>
  </article>`;
}

// What a tap on a program opens: its live web build when the feed has one, otherwise the newest build
// of this side - which is what the card's own Open button does, so the rail cannot disagree with it.
function urlFor(p, side) {
  if (p.web) return p.web;
  const b = side === 'mobile' ? p.mobile : p.desktop;
  return (b && b.url) || '';
}

// One list for both the rail and the count beside it, so they cannot disagree.
function sideProducts() {
  if (!S.feed) return [];
  // What he can use comes first: a draft keeps its place at the end rather than on the first screen.
  const draft = p => statusOf(p).key === 'draft';
  const list = S.feed.products;
  return list.filter(p => !draft(p)).concat(list.filter(draft));
}

// ---- The workspace: the four regions of direction 4, drawn from the same feed the catalogue drew.
// The rail is every program on this side; the inspector is the chosen one's record, in the same card
// the catalogue used; the strip is the feed's own dates, newest last. Nothing here is typed in.
function renderCatalogue() {
  const L = t();
  const side = S.side;
  const products = sideProducts();
  const find = document.getElementById('ws-find');
  const q = (find && find.value || '').trim().toLowerCase();
  const shown = q ? products.filter(p => p.name.toLowerCase().includes(q)) : products;

  const rail = document.getElementById('rail');
  if (rail) {
    rail.innerHTML = shown.map(p => {
      const st = statusOf(p);
      const icon = p.icon ? `<img src="${esc(p.icon)}" alt="" />` : '';
      const dot = st.cls ? `<span class="st ${esc(st.cls)}"></span>` : '';
      return `<button class="ws-tile" type="button" data-id="${p.id}" aria-current="${S.selected === p.id ? 'true' : 'false'}"
        title="${esc(p.name)}"><span class="well">${icon}</span><b>${esc(p.name)}</b>${dot}</button>`;
    }).join('') || `<p class="small">${esc(L.noneFor)}</p>`;
    for (const img of rail.querySelectorAll('.well img')) {
      img.addEventListener('error', () => { const w = document.createElement('span'); img.replaceWith(w); }, { once: true });
    }
  }

  // The note above the workspace, said once: offline, a feed that came back short, or a phone lane
  // being read on a computer. A fact about the page, not fourteen times inside fourteen rows.
  const note = document.getElementById('feednote');
  if (note) {
    const off = typeof navigator !== 'undefined' && navigator.onLine === false;
    const short = !off && feedIncomplete();
    const oldFeed = S.feed && S.feed.staleAt ? L.staleFeed(fmtTime(S.feed.staleAt)) : '';
    const phoneFromDesk = side === 'mobile' && !onAPhone() ? L.phoneBuildHere : '';
    const text = off ? L.offline : (oldFeed || (short ? L.feedUnread : '') || phoneFromDesk);
    note.textContent = text;
    note.classList.toggle('hidden', !text);
  }

  const chosen = products.find(p => p.id === S.selected) || null;
  renderInspector(chosen, side);
  renderStrip(chosen, products, side);
  renderCrumb(chosen, side, products.length);
}

function renderCrumb(p, side, count) {
  const L = t();
  const title = document.getElementById('ws-title');
  const sub = document.getElementById('ws-sub');
  if (!title) return;
  title.textContent = side === 'computer' ? L.computer : L.mobile;
  sub.textContent = L.programs(count);
}

function renderInspector(p, side) {
  const host = document.getElementById('ws-insp');
  if (!host) return;
  const L = t();
  const rows = p ? [
    p.desktop ? `<div class="irow"><span>${esc(L.computer)}</span><b class="num">${esc(p.desktop.version)}</b></div>` : '',
    p.mobile ? `<div class="irow"><span>${esc(L.mobile)}</span><b class="num">${esc(p.mobile.version)}</b></div>` : '',
    p.web ? `<div class="irow"><span>${esc(L.web)}</span><b>${esc(L.live)}</b></div>` : ''
  ].filter(Boolean).join('') : '';
  host.innerHTML = p
    ? card(p, side).replace('</article>', `${rows ? `<div class="irows">${rows}</div>` : ''}</article>`)
    : `<div class="card"><div class="empty">${esc(L.choose)}</div></div>`;
  for (const img of host.querySelectorAll('img.icon')) {
    img.addEventListener('error', () => { const w = document.createElement('span'); w.className = 'icon'; img.replaceWith(w); }, { once: true });
  }
}

// The strip is the feed's record of when things landed. A chosen program shows its own builds; with
// nothing chosen it shows the fleet's newest, which is what the hub is for: what changed, and when.
function renderStrip(chosen, products, side) {
  const host = document.getElementById('ws-timeline');
  if (!host) return;
  const L = t();
  const rows = [];
  if (chosen) {
    for (const plat of ['desktop', 'mobile']) {
      const b = chosen[plat];
      if (b) rows.push({ label: b.version, date: b.published_at, cls: statusOf(chosen).cls, plat });
    }
    if (chosen.web) rows.push({ label: L.web, date: '', cls: 'none', plat: 'web' });
  } else {
    for (const p of products) {
      if (!p.newest) continue;
      rows.push({ label: p.name, date: p.newest.published_at, cls: statusOf(p).cls });
    }
  }
  rows.sort((a, b) => String(a.date || '') < String(b.date || '') ? -1 : 1);
  const shown = rows.slice(-7);
  const head = chosen
    ? `<div class="head"><b>${esc(chosen.name)}</b><span>${esc(L.build)}</span></div>`
    : `<div class="head"><b>${esc(L.inProgress)}</b><span>${esc(L.foot)}</span></div>`;
  const marks = shown.map(r => {
    const day = r.date ? fmtDate(r.date) : '';
    return `<div class="mk ${esc(r.cls || '')}" title="${esc((r.label || '') + ' ' + day)}"><i>${esc(r.label || '')}</i><s style="height:${r.date ? 100 : 34}%"></s><em>${esc(day)}</em></div>`;
  }).join('');
  host.innerHTML = head + `<div class="track">${marks || `<span class="small">${esc(L.noneFor)}</span>`}</div>`;
}

async function probeAll() {
  if (!S.feed) return;
  const entries = await Promise.all(S.feed.products.map(async p => [p.id, await window.hub.state(p.id)]));
  S.installed = Object.fromEntries(entries);
}

function enter(side) {
  S.side = side;
  // Computer is the landscape catalogue, Mobile is the portrait one - two layouts, and on a phone
  // the choice turns the device so the layout is the one he picked.
  document.body.dataset.side = side;
  if (window.hub && window.hub.setSide) window.hub.setSide(side);
  setText('side-label', side === 'computer' ? t().computer : t().mobile);
  document.getElementById('entry').classList.add('hidden');
  document.getElementById('workspace').classList.remove('hidden');
  if (S.feed) {
    // The workspace opens on something rather than on an empty preview: the first program of this side.
    const first = sideProducts()[0];
    if (first && !S.selected) S.selected = first.id;
    renderCatalogue();
    probeAll().then(renderCatalogue);
    if (first) openProgram(first, urlFor(first, side));
  }
  // The hub came back to the front: a program may have been installed, updated or removed behind it. Ask the
  // machine again rather than redrawing what was true when the window was last looked at.
  if (window.hub && window.hub.onFocus) {
    window.hub.onFocus(() => { if (S.feed && !document.getElementById('workspace').classList.contains('hidden')) probeAll().then(renderCatalogue); });
  }
}

function backToEntry() {
  S.side = null;
  delete document.body.dataset.side;
  if (window.hub && window.hub.setSide) window.hub.setSide('entry');
  document.getElementById('workspace').classList.add('hidden');
  document.getElementById('entry').classList.remove('hidden');
}

// ---- App info: what this program is, read from the program itself rather than typed in here.
function infoRow(label, value, extra) {
  return `<div class="info-row"><span class="info-k">${esc(label)}</span><span class="info-v">${esc(value)}` +
    (extra ? ` <span class="info-x">${esc(extra)}</span>` : '') + `</span></div>`;
}

// A count is a measurement. When a source did not answer, nothing measured that source's builds, and
// printing 0 would say "none of your programs was ever built for a phone" - a fact nobody read. The
// row says what could not be read, and why, the way the update block names its state instead of
// leaving a blank where a version would go.
function unreadNote(errs) {
  const L = t();
  const list = errs || [];
  if (!list.length) return null;
  const first = list[0] || {};
  const why = String(first.message || '').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ')
    .replace(/\s+(from|at|on)\s*$/i, '').trim().slice(0, 60);
  const parts = [];
  if (first.source) parts.push(String(first.source));
  parts.push(why || L.didNotAnswer);
  if (list.length > 1) parts.push(L.more(list.length - 1));
  return parts.join(' \u00b7 ');
}

// A number is only useful with the time it was read. When a source answered from this machine's disk
// instead of the network, the count is real but it is old, and the row says both.
function staleNote(feed) {
  const L = t();
  if (!feed || !feed.staleAt) return null;
  return L.lastRead(fmtTime(feed.staleAt));
}

// ---- The updater, said in words. The shell's own updater reports; this panel is where a person sees
// it. A silent updater cannot be told apart from a broken one, so every step is named: checking, the
// version that is available, the download with a percentage, and what happened when it ended.
function updaterBlock(st, canUpdate, hub) {
  const L = t();
  const line = (html, extra) => `<div class="up"><span class="up-line">${html}</span>${extra || ''}</div>`;
  const phase = (st && st.phase) || null;
  if (phase === 'checking') return line(esc(L.upChecking));
  if (phase === 'downloading') {
    const pct = typeof st.pct === 'number' ? ' · ' + st.pct + '%' : '';
    const w = Math.max(2, Math.min(100, st.pct || 0));
    return `<div class="up"><span class="up-line">${esc(L.upDownloading)} ${esc(st.version || '')}${pct}</span><span class="up-bar"><i style="width:${w}%"></i></span></div>`;
  }
  if (phase === 'restarting') return line(`${esc(L.upRestarting)} <b>${esc(st.version || '')}</b>`);
  if (phase === 'failed') return `<div class="up"><span class="up-line">${esc(L.upFailed)}</span><span class="up-note">${esc(st.why || '')}</span></div>`;
  if (phase === 'installing') return line(esc(L.upInstaller));
  if (phase === 'nobridge') return line(esc(L.upNoBridge));
  // The phone: the update is the hub's own release, and Android's install prompt is the one step the
  // app cannot take for him. Both are said before the tap, not after.
  if (phase === 'android') {
    if (canUpdate && hub && hub.newest) {
      return `<div class="up"><span class="up-line"><b>${esc(hub.newest)}</b> ${esc(L.upAvailable)}</span>` +
        `<button class="btn" type="button" data-update="phone">${esc(L.upGet)}</button>` +
        `<span class="up-note">${esc(L.upOsPrompt)}</span></div>`;
    }
    if (!hub || !hub.newest || feedIncomplete()) return line(esc(L.upUnknown));
    return line(esc(L.upCurrent));
  }
  if (phase === 'web') {
    // "there is nothing to install" is true of the page and false of the machine reading it: the release
    // this page names carries an installer for this computer. Say both, and give the door.
    const f = hubInstaller();
    if (!f) return line(esc(L.upWeb));
    const v = (hub && hub.newest) ? ` <b>${esc(hub.newest)}</b>` : '';
    // Not L.upWeb beside a download button: "there is nothing to install" next to a door that installs
    // something is a panel arguing with itself, and the person reading it cannot tell which half is true.
    return `<div class="up"><span class="up-line">${esc(L.upWebDoor)}</span>` +
      `<a class="btn" href="${esc(f.url)}" download rel="noopener">${esc(L.upGetComputer)}${v}</a></div>`;
  }
  if (phase === 'report' && st.info) {
    const info = st.info;
    if (info.available) {
      return `<div class="up"><span class="up-line"><b>${esc(info.version)}</b> ${esc(L.upAvailable)}</span>` +
        `<button class="btn" type="button" data-update="apply">${esc(L.upUpdateNow)}</button></div>`;
    }
    if (info.noRelease) return line(esc(L.upNoRelease));
    if (info.offline) return `<div class="up"><span class="up-line">${esc(L.upOffline)}</span><span class="up-note">${esc(info.error || '')}</span></div>`;
    if (info.current || info.latest) {
      const cur = info.current ? `<b>${esc(info.current)}</b> ` : '';
      return line(`${cur}${esc(L.upCurrent)}`);
    }
  }
  return '';
}

async function updaterStateNow() {
  try {
    if (window.hub && window.hub.update && window.hub.update.check) {
      const info = await window.hub.update.check();
      if (info && info.android) return { phase: 'android' };
      if (info && info.web) return { phase: 'web' };
      return { phase: 'report', info: info || {} };
    }
  } catch (e) { return { phase: 'failed', why: String((e && e.message) || e) }; }
  // No bridge in this build. 'web' would be a lie on a packaged desktop build: the web build genuinely
  // has no updater, a desktop build that exposes nothing is MISSING one, and the two need different
  // sentences and different fixes. On 2026-12-17 the Windows proof read this as 'web' and could not
  // tell a product with no updater from a product whose bridge did not load.
  return { phase: 'nobridge' };
}

// The shell asks on launch and on a schedule. When its answer arrives and the panel is open, redraw it
// there rather than waiting for a press or for the panel to be reopened.
if (window.hub && window.hub.update && window.hub.update.onState) {
  window.hub.update.onState(info => {
    if (!document.getElementById('updater')) return;
    showInfo();
  });
}

function wireUpdater(host, canUpdate, hub) {
  host.querySelectorAll('[data-update]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (btn.dataset.update === 'apply') {
        btn.disabled = true;
        const st = { phase: 'downloading', version: (hub && hub.newest) || '', pct: 0 };
        host.innerHTML = updaterBlock(st, canUpdate, hub);
        const un = window.hub.update.onProgress(p => {
          const pct = p && typeof p.pct === 'number' ? p.pct : 0;
          host.innerHTML = updaterBlock({ phase: 'downloading', version: st.version, pct }, canUpdate, hub);
        });
        const r = await window.hub.update.apply();
        if (typeof un === 'function') un();
        if (r && r.ok && r.restarting) { host.innerHTML = updaterBlock({ phase: 'restarting', version: st.version }, canUpdate, hub); return; }
        if (r && r.ok && (r.manual || r.installing)) { host.innerHTML = updaterBlock({ phase: 'installing' }, canUpdate, hub); return; }
        // A build without the installer plugin - an older phone app - still has the browser handoff. It is the
        // fallback now, not the only path: the download and the digest are the app's where it can take them.
        if (r && r.fallback) {
          const u = await window.hub.updateSelf(hub && hub.apk);
          if (u && u.ok) { host.innerHTML = updaterBlock({ phase: 'installing' }, canUpdate, hub); return; }
        }
        const why = !r ? '' : (r.reason === 'checksum' ? t().upBadChecksum : r.reason === 'no checksum published' ? t().upNoChecksum : (r.reason || ''));
        host.innerHTML = updaterBlock({ phase: 'failed', why }, canUpdate, hub);
        wireUpdater(host, canUpdate, hub);
        return;
      }
      // An app whose own bridge still reports only "android" (any build before the install leg): the page is
      // the newest one, so try the installer path first and fall back to the browser handoff it always had.
      if (btn.dataset.update === 'phone') {
        btn.disabled = true;
        btn.textContent = t().upDownloading;
        const applied = window.hub.update && window.hub.update.apply ? await window.hub.update.apply() : null;
        if (applied && (applied.ok || applied.installing)) { host.innerHTML = updaterBlock({ phase: 'installing' }, canUpdate, hub); return; }
        const r = await window.hub.updateSelf(hub && hub.apk);
        if (!r || !r.ok) { btn.disabled = false; btn.textContent = t().upGet; }
      }
    });
  });
}

async function showInfo() {
  const L = t();
  const body = document.getElementById('info-body');
  body.innerHTML = `<div class="info-wait">${esc(L.reading)}</div>`;
  document.getElementById('workspace').classList.add('hidden');
  document.getElementById('appinfo').classList.remove('hidden');
  const own = window.hub.appInfo ? await window.hub.appInfo() : {};
  const hub = (S.feed && S.feed.hub) || {};
  const products = (S.feed && S.feed.products) || [];
  const canUpdate = S.platform !== 'web' && hub.newest && hub.version && hub.newest !== hub.version;
  const noRelease = hub.release === 'not published';
  // A row that says "not readable here" about the program's own build is a row that admits it cannot
  // do its job, and he reads that as a bug in his program. When the build is unknown the row is gone.
  const buildId = own.build || (hub.commit ? String(hub.commit).slice(0, 7) : null);
  const rows = [
    // The updater block below says what is available; repeating it here would be one fact twice.
    infoRow(L.version, (own.version || hub.version || L.unknown) + (noRelease ? `  ·  ${L.noRelease}` : '')),
    infoRow(L.packageId, own.appId || 'group.datum.hub'),
    infoRow(L.thisBuild, own.platform || S.platform)
  ];
  if (buildId) rows.splice(1, 0, infoRow(L.build, buildId));
  // The two commits are different facts and a reader who sees one will compare it against the other, so
  // both are named where the package carries them: the tree this build was made from, and the workflow
  // that published it. They are short because a full sha in a row is a wall; the document holds the rest.
  if (own.source) rows.splice(2, 0, infoRow(L.source, String(own.source).slice(0, 7)));
  if (own.runId || own.publisher) {
    rows.splice(3, 0, infoRow(L.publishedBy, own.runId ? 'run ' + own.runId : String(own.publisher).slice(0, 7)));
  }
  if (S.feed) {
    // Phone and computer builds are worked out from the release lists, so a source that did not answer
    // leaves those two unmeasured - the count over them cannot be read, and 0 is not the answer. The
    // web count comes from the registry, which did answer, so it stays a count.
    const unread = unreadNote(S.feed.errors);
    const old = staleNote(S.feed);
    rows.push(infoRow(L.programsCount, String(products.length), old));
    rows.push(infoRow(L.withWeb, String(products.filter(x => x.web).length), old));
    rows.push(unread ? infoRow(L.withPhone, L.couldNotRead, unread)
      : infoRow(L.withPhone, String(products.filter(x => x.mobile).length), old));
    rows.push(unread ? infoRow(L.withDesktop, L.couldNotRead, unread)
      : infoRow(L.withDesktop, String(products.filter(x => x.desktop).length), old));
    // Both times are true and they are not the same fact: when the copy was taken, and when the app last
    // tried to replace it. One word for both is what made the panel contradict itself.
    const taken = S.feed.staleAt || S.feed.fetchedAt;
    const tried = S.feed.fetchedAt;
    const regNote = `${L.copyTaken(fmtTime(taken))}${tried && tried !== taken ? ' · ' + L.triedAt(fmtTime(tried)) : ''}`;
    rows.push(infoRow(L.registry, S.feed.registryFrom === 'remote' ? L.remote : L.bundled, regNote));
  } else if (S.error) {
    // No feed at all: every one of these is unread, not zero. The reason goes on the first row.
    rows.push(infoRow(L.programsCount, L.couldNotRead, unreadNote([{ message: S.error }])));
    rows.push(infoRow(L.withWeb, L.couldNotRead));
    rows.push(infoRow(L.withPhone, L.couldNotRead));
    rows.push(infoRow(L.withDesktop, L.couldNotRead));
  }
  body.innerHTML = `<div class="info-name">DATUM</div>
    <div class="info-what">${esc(L.whatText)}</div>
    <div class="info-note">${esc(L.needsNet)}</div>
    <div id="updater"></div>
    <div class="info-rows">${rows.join('')}</div>
    <div class="info-legal"><a href="https://datumhq.pages.dev/privacy" rel="noopener">${esc(L.privacy)}</a> · <a href="https://datumhq.pages.dev/terms" rel="noopener">${esc(L.terms)}</a></div>
    <div class="info-credit">${esc(L.credits)} DATUM Technology Group</div>`;
  const upHost = document.getElementById('updater');
  if (upHost) {
    upHost.innerHTML = updaterBlock({ phase: 'checking' }, canUpdate, hub);
    updaterStateNow().then(st => {
      if (!document.getElementById('updater')) return;
      upHost.innerHTML = updaterBlock(st, canUpdate, hub);
      wireUpdater(upHost, canUpdate, hub);
    });
  }
}

function hideInfo() {
  document.getElementById('appinfo').classList.add('hidden');
  document.getElementById('workspace').classList.remove('hidden');
}

// ---- Opening a program: it runs inside the hub, under a bar the hub draws itself, so the way out is
// always there - in the APK there is no browser bar to fall back on.
function openProgram(p, url) {
  if (!url) return;
  const L = t();
  document.getElementById('program-name').textContent = p.name;
  document.getElementById('program-back-label').textContent = L.close;
  document.getElementById('program-open-label').textContent = L.openIt;
  const frame = document.getElementById('program-frame');
  const own = document.getElementById('program-own');
  const openBtn = document.getElementById('program-open');
  openBtn.dataset.url = url;
  if (p.frameable === false) {
    // It refuses to be framed, so the hub does not show an empty box: it says so and offers the way in.
    frame.classList.add('hidden');
    frame.removeAttribute('src');
    const st2 = document.getElementById('program-state');
    if (st2) { st2.classList.add('hidden'); clearTimeout(openProgram._wait); }
    own.classList.remove('hidden');
    own.innerHTML = `<div class="own-name">${esc(p.name)}</div><div class="own-line">${esc(L.opensOwnWindow)}</div>`;
    openBtn.classList.remove('hidden');
    openBtn.dataset.url = url;
  } else {
    own.classList.add('hidden');
    openBtn.classList.remove('hidden');
    frame.classList.remove('hidden');
    frame.title = p.name;
    // AN EMPTY BOX IS NOT A LOOK. Until the program's page paints, the frame says so in words in the hub's own
    // language - an absence that stays silent reads as a design choice, the same rule the feed's error line
    // follows. The frame carries a token background so the box is a panel in either mode rather than a hole, and
    // once the page paints it covers that background with its own look: nothing here paints over a program.
    const st = document.getElementById('program-state');
    const showState = (msg) => { if (st) { st.textContent = msg; st.classList.remove('hidden'); } };
    const hideState = () => { if (st) st.classList.add('hidden'); };
    frame.onload = hideState;
    showState(L.opening);
    // ASK THE HOST BEFORE FRAMING IT. A cross-origin frame fires load for its own error page as readily as for
    // the program, so a failed navigation would hide this state and leave the browser's error page in the box -
    // which in a dark-scheme headless render is a black slab on a white page. An opaque no-cors request settles
    // what the frame cannot: reachable, or not. Reachable and the frame is set; not, the box keeps the words and
    // stays empty, and nothing here paints over a program that does load.
    // THREE DECISIONS, ONE BLACK PANEL - read this before adding another check here. On 2026-12-30 the policy in
    // index.html allowed frame-src https: but named only 'self' and the feed's two hosts in connect-src, so this
    // probe was refused for every program while the frame it guards was allowed; the catch below then emptied the
    // frame; and emptying it loads about:blank, whose load fired frame.onload and hid the sentence the catch had
    // just written. Each link is small and defensible alone. Together they made the box silent - no words, no
    // program - for all fourteen programs, in both modes, on both sides. A new host check needs all three: the
    // policy covers what it fetches, the failure path keeps its words, and no load handler stays armed on a frame
    // that is not loading the program.
    fetch(url, { mode: 'no-cors', cache: 'no-store' })
      .then(() => { frame.src = url; })
      .catch(() => {
        // Removing src loads about:blank in the frame, and that load fires frame.onload, which would hide the
        // sentence that explains the empty box one tick after it was written. The check failed, so the frame's
        // own load says nothing about the program: drop the handler before the box is emptied.
        frame.onload = null;
        frame.removeAttribute('src');
        showState(L.pageNotLoaded);
      });
  }
  S.program = { id: p.id, name: p.name, url: url };
  // A new program starts with the way out collapsed to one pill on a phone.
  const vbar = document.querySelector('.viewer-bar');
  if (vbar) { vbar.classList.remove('open-actions'); const mb = document.getElementById('program-more'); if (mb) mb.setAttribute('aria-expanded', 'false'); }
  S.selected = p.id;
  document.getElementById('viewer').classList.remove('hidden');
  const ph = document.getElementById('ws-placeholder');
  if (ph) ph.classList.add('hidden');
  renderCrumb(p, S.side, sideProducts().length);
  renderInspector(p, S.side);
}

function closeProgram() {
  const frame = document.getElementById('program-frame');
  S.program = null;
  document.getElementById('viewer').classList.add('hidden');
  const st3 = document.getElementById('program-state');
  if (st3) { st3.classList.add('hidden'); clearTimeout(openProgram._wait); }
  frame.src = 'about:blank';
  const ph = document.getElementById('ws-placeholder');
  if (ph) ph.classList.remove('hidden');
}

function takeReturn() {
  let m = null;
  try {
    m = JSON.parse(localStorage.getItem('hub.return') || 'null');
    localStorage.removeItem('hub.return');
  } catch (e) { m = null; }
  return m && m.side ? m : null;
}

document.getElementById('pick-computer').addEventListener('click', () => enter('computer'));
document.getElementById('pick-mobile').addEventListener('click', () => enter('mobile'));
const backBtn = document.getElementById('back'); if (backBtn) backBtn.addEventListener('click', backToEntry);
const infoBtn = document.getElementById('info'); if (infoBtn) infoBtn.addEventListener('click', showInfo);
document.getElementById('program-back').addEventListener('click', closeProgram);
// The phone's single pill: tap to reveal the two actions, and collapse again as soon as one is taken.
document.getElementById('program-more').addEventListener('click', () => {
  const bar = document.querySelector('.viewer-bar');
  const open = bar.classList.toggle('open-actions');
  document.getElementById('program-more').setAttribute('aria-expanded', open ? 'true' : 'false');
});
document.getElementById('program-open').addEventListener('click', ev => {
  const url = ev.currentTarget.dataset.url;
  if (!url) return;
  try { localStorage.setItem('hub.return', JSON.stringify({ side: S.side, scroll: document.getElementById('rail').scrollLeft })); } catch (e) { /* no storage, still opens */ }
  window.location.href = url;
});
document.getElementById('info-back').addEventListener('click', hideInfo);
const langBtn = document.getElementById('lang'); if (langBtn) langBtn.addEventListener('click', () => { S.lang = S.lang === 'en' ? 'ar' : 'en'; applyLang(); });

const langWs = document.getElementById('lang-ws'); if (langWs) langWs.addEventListener('click', () => { S.lang = S.lang === 'en' ? 'ar' : 'en'; applyLang(); });
const wsFind = document.getElementById('ws-find'); if (wsFind) wsFind.addEventListener('input', () => { if (S.feed) renderCatalogue(); });

// ---- The tab bar is how the hub moves: the two catalogues and what this program is. It replaces the
// back pill and the lone i that used to sit in the header, so the header keeps one name and one action.
// A tab says which place you are in with aria-selected, which is also what the stylesheet reads.
function paintTabs() {
  const onInfo = !document.getElementById('appinfo').classList.contains('hidden');
  for (const b of document.querySelectorAll('.tab')) {
    const which = b.dataset.tab;
    const on = onInfo ? which === 'info' : which === S.side;
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  }
}
function goTab(which) {
  if (which === 'info') { showInfo(); paintTabs(); return; }
  if (!document.getElementById('appinfo').classList.contains('hidden')) hideInfo();
  enter(which);
  paintTabs();
}
for (const b of document.querySelectorAll('.tab')) b.addEventListener('click', () => goTab(b.dataset.tab));
paintTabs();

document.getElementById('workspace').addEventListener('click', async ev => {
  // A tile in the rail chooses the program; the card in the inspector carries the actions.
  const tile = ev.target.closest('.ws-tile');
  if (tile) {
    const p = S.feed.products.find(x => x.id === tile.dataset.id);
    if (p) { openProgram(p, urlFor(p, S.side)); renderCatalogue(); }
    return;
  }
  const btn = ev.target.closest('button[data-act]');
  if (!btn) return;
  const { act, id, plat, url } = btn.dataset;
  const p = S.feed.products.find(x => x.id === id);
  if (!p) return;
  if (act === 'open' || act === 'web') { openProgram(p, url || p.web); return; }
  // A phone opens a desktop program on its own page, full screen, in this tab - not in the hub's frame.
  if (act === 'visit') { if (p && p.web) window.location.href = p.web; return; }
  if (act === 'download') {
    const r = await (window.hub.download ? window.hub.download(id, plat) : { ok: false, error: 'not available here' });
    S.busy[id] = r.ok ? (r.note || t().downloading) : r.error;
    renderCatalogue();
    return;
  }
  if (act === 'run') { const r = await window.hub.run(id); if (!r.ok) S.busy[id] = r.error; renderCatalogue(); return; }
  if (act === 'install') {
    S.busy[id] = t().downloading;
    renderCatalogue();
    const r = await window.hub.install(id, plat);
    S.busy[id] = r.ok ? (r.note || (r.installed ? t().done : t().saved)) : r.error;
    await probeAll();
    renderCatalogue();
  }
});

window.hub.onProgress(p => {
  if (!p || !p.productId) return;
  const pct = p.total ? Math.round((p.got / p.total) * 100) + '%' : '';
  S.busy[p.productId] = `${t().downloading} ${p.version || ''} ${pct}`.trim();
  renderCatalogue();
});

window.addEventListener('online', () => { if (S.side) renderCatalogue(); });
window.addEventListener('offline', () => { if (S.side) renderCatalogue(); });

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (S.program) { closeProgram(); return; }
  if (S.side) backToEntry();
});

try { S.theme = localStorage.getItem('hub.theme') === 'day' ? 'day' : 'night'; } catch (e) { S.theme = 'night'; }
paintTheme();
for (const id of ['theme-ws', 'theme-info']) {
  const b = document.getElementById(id);
  if (b) b.addEventListener('click', () => setTheme(S.theme === 'day' ? 'night' : 'day'));
}
applyLang();
// Coming back from a program lands on the card he left, not at the top of the list.
const RETURN = takeReturn();
loadFeed(true).then(() => { if (RETURN) { enter(RETURN.side); const rl = document.getElementById('rail'); if (rl) rl.scrollLeft = RETURN.scroll || 0; } });
// The catalogue is never a snapshot: it re-reads the feed while it is open, so a build
// published a minute ago is already on screen without pressing anything.
setInterval(() => { if (S.side) loadFeed(false); }, 60 * 1000);
