'use client';
import Link from 'next/link';
import Icon from '@/components/Icon';
import AudienceSwitch from '@/components/AudienceSwitch';
import DemoRequest from '@/components/landing/DemoRequest';
import LiveDemo from '@/components/landing/LiveDemo';
import TableTent from '@/components/landing/TableTent';
import HotelLeadForm from '@/components/landing/HotelLeadForm';
import ScrollReveal from '@/components/landing/ScrollReveal';
import LangToggle from '@/components/landing/LangToggle';
import { SUBSCRIBE_WHATSAPP } from '@/lib/plans';
import { Lang, useStoredLang } from '@/lib/hotel';

function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <img src="/icon.png" alt="" className="w-9 h-9 object-contain" />
      <span className={'font-display font-extrabold tracking-[0.22em] text-[15px] ' + (light ? 'text-white' : 'text-ink-950')}>OUT<span className="text-gold-400">AM</span></span>
    </span>
  );
}

function Check() {
  return <span className="w-5 h-5 rounded-full bg-gold-400 text-ink-950 flex items-center justify-center flex-shrink-0 mt-0.5"><Icon name="check" size={12} strokeWidth={3} /></span>;
}

/** Téléphone du héros : le menu tel que le client le voit. */
function HeroPhone({ lang }: { lang: Lang }) {
  const L = (fr: string, en: string) => (lang === 'en' ? en : fr);
  return (
    <div className="rounded-[2.4rem] bg-[#1C1A17] p-2.5 ring-1 ring-white/10 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.8)] w-[250px] sm:w-[270px]">
      <div className="rounded-[1.9rem] overflow-hidden bg-white text-ink-950">
        <div className="px-3.5 pt-7 pb-1">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-ink-950 text-white font-display font-extrabold flex items-center justify-center flex-shrink-0">C</span>
            <p className="font-display font-extrabold text-[17px] leading-none">Chez Fatou</p>
          </div>
          <div className="mt-3 rounded-xl border border-ink-200 px-2.5 py-1.5 flex items-center gap-1.5 text-[11.5px] text-ink-400"><Icon name="search" size={13} />{L('Rechercher un plat...', 'Search for a dish...')}</div>
          <span className="inline-block mt-2 text-[11px] font-bold text-[#BE123C] border border-[#BE123C] rounded-full px-2.5 py-0.5">{L('En promo (1)', 'On offer (1)')}</span>
        </div>
        <div className="px-3.5 pt-2 pb-4 text-[12.5px]">
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3">
            <p className="text-[11px] font-bold text-amber-800">{L('Menu du jour', 'Today’s special')}</p>
            <div className="flex items-center justify-between gap-2 mt-1"><p className="font-semibold truncate">Soupou kandja</p><span className="font-semibold whitespace-nowrap">2 500 F</span></div>
          </div>
          <p className="font-display font-bold text-[15px] mt-4 mb-1">{L('Plats', 'Dishes')}</p>
          <div className="flex justify-between gap-2 py-1.5"><span className="flex items-center gap-1.5 min-w-0"><span className="text-[10px] font-bold text-white bg-[#BE123C] rounded px-1">−20%</span>Thiéboudienne</span><b className="whitespace-nowrap text-[#BE123C]">2 800 F</b></div>
          <div className="flex justify-between py-1.5"><span>Yassa poulet</span><b>3 000 F</b></div>
          <div className="flex justify-between py-1.5"><span>Mafé</span><b>2 500 F</b></div>
          <p className="font-display font-bold text-[15px] mt-3 mb-1">{L('Boissons', 'Drinks')}</p>
          <div className="flex justify-between py-1.5"><span>Bissap</span><b>500 F</b></div>
          <div className="flex justify-between py-1.5"><span>Bouye</span><b>700 F</b></div>
        </div>
      </div>
    </div>
  );
}

/** Page d'accueil restaurants (/), en français ou en anglais au choix du visiteur. */
export default function HomeLanding() {
  // Même clé que /hotels et l'espace hôtel : la langue choisie suit le visiteur sur tout le site public.
  const [lang, setLang] = useStoredLang('outam_hotel_lang', 'fr');
  const L = (fr: string, en: string) => (lang === 'en' ? en : fr);

  const PAPER_VS_OUTAM = [
    { before: L('Le prix du poisson a monté : on barre au stylo, ou on perd de l’argent sur chaque assiette.', 'Fish prices went up: you cross out the price with a pen, or lose money on every plate.'), after: L('Vous changez le prix depuis votre téléphone. C’est en ligne tout de suite.', 'You change the price from your phone. It is live straight away.') },
    { before: L('Le client commande le mafé, le serveur revient dix minutes après : il n’y en a plus.', 'A guest orders the mafé, the waiter comes back ten minutes later: it has run out.'), after: L('Un plat épuisé sort du menu d’un geste, et revient quand vous voulez.', 'A sold-out dish leaves the menu in one tap, and comes back whenever you like.') },
    { before: L('Le plat du jour est écrit sur une ardoise que la moitié de la salle ne voit pas.', 'The daily special is written on a board half the room cannot see.'), after: L('Le plat du jour s’affiche en haut du menu, sur chaque téléphone.', 'The daily special shows at the top of the menu, on every phone.') },
    { before: L('Les cartes se tachent et se déchirent. Il faut réimprimer, et repayer.', 'Menus get stained and torn. You reprint them, and pay again.'), after: L('Un QR code sur la table suffit. Il ne s’abîme pas quand le menu change.', 'A QR code on the table is enough. It does not wear out when the menu changes.') },
  ];

  const SCREENS = [
    { src: '/apercus/inscription.webp', t: L('Vous créez votre menu', 'You create your menu'), d: L('Le nom du restaurant, votre numéro, votre adresse. Deux minutes, depuis votre téléphone.', 'Your restaurant’s name, phone number and address. Two minutes, from your phone.'), alt: L('Inscription d’un restaurant sur OUTAM, sur un iPhone', 'Restaurant sign-up on OUTAM, on an iPhone') },
    { src: '/apercus/menu-client.webp', t: L('Vos clients scannent et regardent', 'Your guests scan and browse'), d: L('Photos, prix, catégories, recherche et promos : tout le menu dans le navigateur, sans application.', 'Photos, prices, categories, search and offers: the whole menu in the browser, no app.'), alt: L('Menu d’un restaurant ouvert sur un iPhone après le scan du QR code', 'A restaurant menu opened on an iPhone after scanning the QR code') },
    { src: '/apercus/menu-client-sombre.webp', t: L('Lisible le jour comme le soir', 'Easy to read, day or night'), d: L('Noir et blanc, textes contrastés, et un mode sombre que le client active d’un geste.', 'Black and white, high-contrast text, and a dark mode the guest turns on in one tap.'), alt: L('Le même menu en mode sombre sur un iPhone', 'The same menu in dark mode on an iPhone') },
  ];

  const CLIENT_FEATURES = [
    { icon: 'flame', title: L('Le plat du jour en premier', 'The daily special first'), text: L('Ce que vous voulez vendre aujourd’hui apparaît en haut, avant tout le reste.', 'What you want to sell today shows at the top, before everything else.') },
    { icon: 'tag', title: L('Des promos qui s’arrêtent seules', 'Offers that end on their own'), text: L('Un prix barré, une date de fin. À l’heure dite, le prix normal revient sans que vous y pensiez.', 'A crossed-out price, an end date. When the time comes, the normal price returns without you thinking about it.') },
    { icon: 'utensils', title: L('Une carte lisible par tous', 'A menu everyone can read'), text: L('Noir et blanc, textes contrastés, mode sombre au choix : la carte se lit facilement, même en plein soleil.', 'Black and white, high-contrast text, optional dark mode: the menu is easy to read, even in bright sunlight.') },
    { icon: 'search', title: L('Photos et recherche', 'Photos and search'), text: L('Une photo donne envie, la recherche fait gagner du temps quand la carte est longue.', 'A photo makes guests hungry, and search saves time when the menu is long.') },
  ];

  const OWNER_FEATURES = [
    { icon: 'scan', title: L('Combien de clients regardent votre menu', 'How many guests look at your menu'), text: L('Chaque scan est compté : vous savez quels jours et à quelles heures votre salle consulte la carte.', 'Every scan is counted: you know which days and times your guests look at the menu.') },
    { icon: 'qr', title: L('Votre QR code, prêt à imprimer', 'Your QR code, ready to print'), text: L('Un modèle OUTAM avec votre logo et votre nom. Téléchargez-le, imprimez-le ou partagez-le, puis collez-le sur les tables, la vitrine, le comptoir.', 'An OUTAM design with your logo and name. Download it, print it or share it, then stick it on tables, the window, the counter.') },
    { icon: 'phone', title: L('Tout depuis votre téléphone', 'Everything from your phone'), text: L('Pas besoin d’ordinateur. Ajoutez un plat avec sa photo pendant le service, entre deux clients.', 'No computer needed. Add a dish with its photo during service, between two guests.') },
  ];

  const STEPS = [
    { t: L('Créez votre compte', 'Create your account'), d: L('Le nom du restaurant, votre numéro, votre logo si vous en avez un. Deux minutes.', 'Your restaurant’s name, your number, your logo if you have one. Two minutes.') },
    { t: L('Ajoutez vos plats', 'Add your dishes'), d: L('Par catégories : plats, boissons, desserts. Un prix, une photo si vous voulez.', 'By category: mains, drinks, desserts. A price, and a photo if you like.') },
    { t: L('Posez le QR code', 'Put up the QR code'), d: L('Imprimez-le et collez-le sur les tables. Vos clients scannent, c’est tout.', 'Print it and stick it on the tables. Your guests scan, that’s all.') },
  ];

  const FREE_FEATURES = [
    L('Tous vos plats et catégories', 'All your dishes and categories'),
    L('Plats du jour illimités', 'Unlimited daily specials'),
    L('Photos et promotions', 'Photos and offers'),
    L('Aucune pub la première année', 'No ads in the first year'),
    L('QR code à télécharger', 'Downloadable QR code'),
    L('Nombre de scans du menu', 'Number of menu scans'),
  ];

  const FAQ = [
    { q: L('Mes clients doivent-ils installer une application ?', 'Do my guests need to install an app?'), a: L('Non. Ils scannent le QR code avec l’appareil photo de leur téléphone, et le menu s’ouvre dans le navigateur. Rien à télécharger.', 'No. They scan the QR code with their phone camera and the menu opens in the browser. Nothing to download.') },
    { q: L('Et si la connexion est lente ?', 'What if the connection is slow?'), a: L('Le menu est pensé pour le téléphone et reste léger : pas de vidéo, pas d’application, juste vos plats et vos prix.', 'The menu is built for phones and stays light: no video, no app, just your dishes and prices.') },
    { q: L('Je ne suis pas à l’aise avec l’informatique. C’est compliqué ?', 'I am not comfortable with computers. Is it complicated?'), a: L('Si vous savez envoyer une photo sur WhatsApp, vous savez ajouter un plat sur OUTAM. Et si vous préférez, on vient vous montrer : demandez une démo.', 'If you can send a photo on WhatsApp, you can add a dish on OUTAM. And if you prefer, we come and show you: ask for a demo.') },
    { q: L('C’est vraiment gratuit ?', 'Is it really free?'), a: L('Oui, pour toujours. Pas d’essai qui se termine, pas de limite : tous vos plats, toutes vos catégories et autant de plats du jour que vous voulez.', 'Yes, forever. No trial that runs out, no limits: all your dishes, all your categories and as many daily specials as you want.') },
    { q: L('Comment OUTAM gagne de l’argent ?', 'How does OUTAM make money?'), a: L('Grâce à la publicité. La première année, votre menu n’en affiche aucune. Ensuite, quelques annonces de commerces et de marques s’affichent en bas de votre menu, après vos plats. C’est ce qui permet de laisser OUTAM gratuit pour tous les restaurants.', 'Through advertising. In the first year, your menu shows none. After that, a few ads from local businesses and brands appear at the bottom of your menu, after your dishes. That is what keeps OUTAM free for every restaurant.') },
    { q: L('Mes clients peuvent-ils commander depuis le menu ?', 'Can my guests order from the menu?'), a: L('Non, le menu sert à consulter : vos plats, vos prix, le menu du jour et les promos. Le client commande au serveur, comme d’habitude.', 'No, the menu is for browsing: your dishes, prices, daily special and offers. Guests order from the waiter, as usual.') },
    { q: L('Je peux changer mes prix quand je veux ?', 'Can I change my prices whenever I want?'), a: L('Autant de fois que vous voulez, sans frais. Le changement est visible dès que le client recharge le menu.', 'As often as you like, at no cost. The change shows as soon as the guest reloads the menu.') },
  ];

  const demoBtn = 'inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 text-white font-semibold px-7 py-4 text-base hover:bg-white/5 hover:border-white/30 transition-colors';

  return (
    <div className="bg-[#FAF9F6] text-ink-900 overflow-x-clip" lang={lang}>
      {/* En-tête */}
      <header className="sticky top-0 z-50 bg-ink-950/90 backdrop-blur-md border-b border-white/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-5 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link href="/" aria-label={L('OUTAM, accueil', 'OUTAM, home')} className="hidden sm:block"><Logo light /></Link>
            <Link href="/" aria-label={L('OUTAM, accueil', 'OUTAM, home')} className="sm:hidden flex-shrink-0"><img src="/icon.png" alt="" className="w-8 h-8 object-contain" /></Link>
            <AudienceSwitch current="restaurant" lang={lang} />
          </div>
          <nav className="hidden lg:flex items-center gap-7 text-sm text-white/60">
            <a href="#apercus" className="hover:text-white transition-colors">{L('Aperçus', 'Screens')}</a>
            <a href="#essayer" className="hover:text-white transition-colors">{L('Essayer', 'Try it')}</a>
            <a href="#tarifs" className="hover:text-white transition-colors">{L('Tarifs', 'Pricing')}</a>
            <a href="#questions" className="hover:text-white transition-colors">{L('Questions', 'FAQ')}</a>
          </nav>
          <div className="flex items-center gap-0.5 sm:gap-2 flex-shrink-0">
            <LangToggle lang={lang} onChange={setLang} />
            <Link href="/auth/login" className="text-sm text-white/80 hover:text-white px-1.5 sm:px-3 py-2">{L('Connexion', 'Log in')}</Link>
            <Link href="/auth/signup" className="hidden sm:inline-flex btn-gold !py-2.5">{L('Créer mon menu', 'Create my menu')}</Link>
          </div>
        </div>
      </header>

      {/* Héros */}
      <section className="relative bg-ink-950 text-white overflow-hidden">
        <div aria-hidden className="absolute -right-40 top-10 w-[560px] h-[560px] rounded-full border border-gold-400/10" />
        <div aria-hidden className="absolute -right-24 top-28 w-[400px] h-[400px] rounded-full border border-gold-400/10" />
        <div className="relative max-w-6xl mx-auto px-5 pt-12 pb-16 lg:pt-20 lg:pb-24 grid lg:grid-cols-[1.15fr_1fr] gap-12 lg:gap-8 items-center">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 text-[13px] text-gold-300 bg-gold-400/10 border border-gold-400/20 rounded-full px-3 py-1.5">
              <Icon name="mapPin" size={14} />{L('Fait au Sénégal, pour les restaurants d’ici', 'Made in Senegal, for local restaurants')}
            </p>
            <h1 className="font-display font-extrabold text-[2.6rem] leading-[1.04] sm:text-6xl lg:text-[4.2rem] tracking-[-0.02em] mt-6">
              {L('Votre menu, sur le téléphone de chaque client.', 'Your menu, on every guest’s phone.')}
            </h1>
            <p className="text-white/65 text-lg leading-relaxed mt-6 max-w-[34rem]">
              {L('Un QR code sur la table, et vos clients voient vos plats, vos prix et le plat du jour. Vous changez un prix depuis votre téléphone\u00a0: c’est à jour tout de suite, sans rien réimprimer.',
                'A QR code on the table, and your guests see your dishes, your prices and the daily special. Change a price from your phone: it is updated straight away, nothing to reprint.')}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mt-8">
              <Link href="/auth/signup" className="btn-gold !text-base !py-4 !px-7 !rounded-2xl">{L('Créer mon menu gratuit', 'Create my free menu')}</Link>
              <DemoRequest lang={lang} className={demoBtn} />
            </div>
            <p className="text-sm text-white/40 mt-5">{L('Gratuit pour toujours, sans limite, et sans pub la première année. Aucune application à installer, ni pour vous ni pour vos clients.', 'Free forever, no limits, and no ads in the first year. No app to install, for you or your guests.')}</p>
          </div>

          <div className="flex justify-center pb-10 sm:pb-6">
            <div className="relative">
              <div className="animate-pop-in"><HeroPhone lang={lang} /></div>
              <TableTent lang={lang} className="absolute -bottom-10 -right-12 rotate-6 scale-[0.78] origin-bottom-right sm:-right-24 sm:-bottom-4 sm:scale-90 lg:right-auto lg:-left-36 lg:bottom-8 lg:-rotate-6 lg:scale-100 lg:origin-bottom-left" />
            </div>
          </div>
        </div>
      </section>

      {/* Papier vs OUTAM */}
      <section data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28">
        <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em] max-w-2xl md:mx-auto md:text-center">
          {L('Le menu papier vous coûte plus cher que vous ne pensez.', 'A paper menu costs you more than you think.')}
        </h2>
        <p className="text-ink-500 text-lg mt-4 max-w-xl md:mx-auto md:text-center">{L('Ce qui se passe tous les jours dans une salle, et ce que ça devient avec OUTAM.', 'What happens every day in a dining room, and what it becomes with OUTAM.')}</p>
        <div className="mt-12 border-t border-ink-200 max-w-5xl mx-auto">
          <div className="hidden md:grid grid-cols-2 gap-10 py-3 text-sm text-ink-400 border-b border-ink-200">
            <span className="text-red-600 font-semibold">{L('Avec le menu papier', 'With a paper menu')}</span><span>{L('Avec OUTAM', 'With OUTAM')}</span>
          </div>
          {PAPER_VS_OUTAM.map((r, i) => (
            <div key={i} data-reveal-item className="grid md:grid-cols-2 gap-3 md:gap-10 py-6 border-b border-ink-200">
              <p className="text-red-600 flex gap-3"><span className="text-red-500 mt-0.5"><Icon name="x" size={18} /></span>{r.before}</p>
              <p className="font-medium text-ink-900 flex gap-3"><Check />{r.after}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Aperçus sur iPhone */}
      <section id="apercus" className="bg-ink-950 text-white scroll-mt-16 overflow-hidden">
        <div data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28">
          <div className="max-w-2xl md:mx-auto md:text-center">
            <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em]">{L('OUTAM, sur un vrai téléphone.', 'OUTAM, on a real phone.')}</h2>
            <p className="text-white/55 text-lg mt-4">{L('Des captures du site tel qu’il est aujourd’hui, sur un iPhone.', 'Screenshots of the live site, as it is today, on an iPhone.')}</p>
          </div>
          <div className="mt-12 lg:mt-16 -mx-5 px-5 flex lg:grid lg:grid-cols-3 gap-6 lg:gap-10 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {SCREENS.map((s, i) => (
              <figure key={s.src} data-reveal-item className={'snap-center flex-shrink-0 w-[72%] sm:w-[44%] lg:w-auto ' + (i === 1 ? 'lg:-translate-y-6' : 'lg:translate-y-4')}>
                <img src={s.src} alt={s.alt} width={600} height={1230} loading="lazy" decoding="async"
                  className="w-full max-w-[290px] mx-auto h-auto drop-shadow-[0_30px_40px_rgba(0,0,0,0.55)]" />
                <figcaption className="mt-6 max-w-[290px] mx-auto">
                  <p className="flex items-center gap-3"><span className="font-display font-extrabold text-3xl text-gold-400 leading-none">{i + 1}</span><span className="font-semibold text-lg leading-snug">{s.t}</span></p>
                  <p className="text-white/55 mt-2 leading-relaxed">{s.d}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Démo interactive */}
      <section id="essayer" className="bg-ink-50 border-y border-ink-100 scroll-mt-16">
        <div data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28">
          <div className="max-w-2xl mb-10 lg:mb-14 md:mx-auto md:text-center">
            <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em]">{L('Essayez, vous êtes le patron.', 'Try it: you are the owner.')}</h2>
            <p className="text-ink-500 text-lg mt-4">{L('Changez le plat du jour, un prix ou une promo\u00a0: regardez le menu de votre client changer en même temps.', 'Change the daily special, a price or an offer: watch your guest’s menu change at the same time.')}</p>
          </div>
          <LiveDemo lang={lang} />
        </div>
      </section>

      {/* Fonctionnalités */}
      <section data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28">
        <div className="grid lg:grid-cols-2 gap-14 lg:gap-20 max-w-5xl mx-auto">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl">{L('Ce que vos clients voient', 'What your guests see')}</h2>
            <div className="mt-8 space-y-7">
              {CLIENT_FEATURES.map(f => (
                <div key={f.icon} data-reveal-item className="flex gap-4">
                  <span className="w-11 h-11 rounded-2xl bg-gold-400 text-ink-950 flex items-center justify-center flex-shrink-0"><Icon name={f.icon} size={20} /></span>
                  <div><h3 className="font-semibold text-lg">{f.title}</h3><p className="text-ink-500 mt-1 leading-relaxed">{f.text}</p></div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl">{L('Ce que vous gagnez', 'What you gain')}</h2>
            <div className="mt-8 space-y-7">
              {OWNER_FEATURES.map(f => (
                <div key={f.icon} data-reveal-item className="flex gap-4">
                  <span className="w-11 h-11 rounded-2xl bg-ink-950 text-gold-400 flex items-center justify-center flex-shrink-0"><Icon name={f.icon} size={20} /></span>
                  <div><h3 className="font-semibold text-lg">{f.title}</h3><p className="text-ink-500 mt-1 leading-relaxed">{f.text}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Mise en route */}
      <section className="bg-ink-950 text-white">
        <div data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28">
          <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em] max-w-2xl md:mx-auto md:text-center">{L('Votre menu en ligne ce soir.', 'Your menu online tonight.')}</h2>
          <p className="text-white/55 text-lg mt-4 max-w-xl md:mx-auto md:text-center">{L('Trois étapes, et votre première table peut scanner.', 'Three steps, and your first table can scan.')}</p>
          <ol className="mt-12 grid md:grid-cols-3 gap-10 md:gap-8 max-w-5xl mx-auto">
            {STEPS.map((s, i) => (
              <li key={i} data-reveal-item className="border-t-2 border-gold-400 pt-5">
                <span className="font-display font-extrabold text-5xl text-gold-400 leading-none">{i + 1}</span>
                <h3 className="font-semibold text-xl mt-4">{s.t}</h3>
                <p className="text-white/55 mt-2 leading-relaxed">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Tarifs */}
      <section id="tarifs" data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28 scroll-mt-16">
        <div className="max-w-2xl md:mx-auto md:text-center">
          <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em]">{L('Gratuit pour tous les restaurants. Pour toujours.', 'Free for every restaurant. Forever.')}</h2>
          <p className="text-ink-500 text-lg mt-3">{L('Pas d’essai qui se termine, pas de limite. Votre première année est sans publicité. Ensuite, OUTAM est financé par la publicité.', 'No trial that runs out, no limits. Your first year is ad-free. After that, OUTAM is funded by advertising.')}</p>
        </div>
        <div className="mt-12 max-w-md mx-auto">
          <div data-reveal-item className="card-lift rounded-3xl bg-ink-950 text-white p-7 sm:p-8 flex flex-col relative overflow-hidden">
            <div aria-hidden className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-gold-400/10" />
            <h3 className="relative font-semibold text-lg">{L('Gratuit', 'Free')}</h3>
            <p className="relative font-display font-extrabold text-5xl mt-3 text-gold-400">0 F</p>
            <p className="relative text-white/55 mt-2">{L('Sans limite de durée. Sans pub la première année.', 'No time limit. No ads in the first year.')}</p>
            <ul className="relative mt-7 space-y-3.5 flex-1">
              {FREE_FEATURES.map(f => <li key={f} className="flex gap-3"><Check />{f}</li>)}
            </ul>
            <Link href="/auth/signup" className="btn-gold !py-3.5 mt-8 relative">{L('Créer mon menu gratuit', 'Create my free menu')}</Link>
          </div>
        </div>
      </section>

      {/* Hôtels */}
      <section id="hotels" data-reveal className="max-w-6xl mx-auto px-5 pb-20 lg:pb-28 scroll-mt-16">
        <div className="max-w-5xl mx-auto rounded-3xl bg-gold-400 text-ink-950 p-6 sm:p-10 grid lg:grid-cols-[1fr_1.1fr] gap-7 lg:gap-12 items-start">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl">{L('Vous dirigez un hôtel\u00a0?', 'Do you run a hotel?')}</h2>
            <p className="mt-3 text-ink-800 leading-relaxed">{L('Découvrez OUTAM Hôtels\u00a0: un QR code dans chaque chambre pour le livret d’accueil, les demandes des clients et le room service, suivis depuis un seul tableau de bord. Un an d’essai gratuit.', 'Discover OUTAM Hotels: a QR code in every room for the welcome guide, guest requests and room service, all followed from a single dashboard. One-year free trial.')}</p>
            <Link href="/hotels" className="btn-primary !rounded-full mt-5 inline-flex">{L('Découvrir OUTAM Hôtels', 'Discover OUTAM Hotels')}</Link>
            <p className="mt-5 text-ink-800 leading-relaxed">{L('Ou laissez vos coordonnées, nous vous appelons pour vous le présenter.', 'Or leave your details and we will call you to present it.')}</p>
          </div>
          <HotelLeadForm lang={lang} />
        </div>
      </section>

      {/* Questions */}
      <section id="questions" className="bg-white border-y border-ink-100 scroll-mt-16">
        <div data-reveal className="max-w-3xl mx-auto px-5 py-20 lg:py-28">
          <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em] md:text-center">{L('Vos questions', 'Your questions')}</h2>
          <div className="mt-10 border-t border-ink-200">
            {FAQ.map((f, i) => (
              <details key={i} data-reveal-item className="group border-b border-ink-200">
                <summary className="flex items-center justify-between gap-4 py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-semibold text-[17px]">
                  {f.q}
                  <span className="w-8 h-8 rounded-full border border-ink-200 flex items-center justify-center flex-shrink-0 transition-transform group-open:rotate-45"><Icon name="plus" size={16} /></span>
                </summary>
                <p className="text-ink-500 leading-relaxed pb-6 -mt-1 pr-12">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Appel final */}
      <section className="bg-ink-950 text-white">
        <div data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28 text-center">
          <img src="/icon.png" alt="" className="w-16 h-16 mx-auto object-contain" />
          <h2 className="font-display font-extrabold text-3xl sm:text-5xl leading-[1.08] tracking-[-0.02em] mt-6 max-w-3xl mx-auto">{L('Vos clients ont déjà le téléphone en main.', 'Your guests already have their phone in hand.')}</h2>
          <p className="text-white/55 text-lg mt-5 max-w-xl mx-auto">{L('Mettez-y votre menu. C’est gratuit, et ça prend moins de temps qu’un service du midi.', 'Put your menu on it. It is free, and it takes less time than a lunch service.')}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-9">
            <Link href="/auth/signup" className="btn-gold !text-base !py-4 !px-8 !rounded-2xl">{L('Créer mon menu gratuit', 'Create my free menu')}</Link>
            <DemoRequest lang={lang} className={demoBtn} />
          </div>
        </div>
        <footer className="border-t border-white/10">
          <div className="max-w-6xl mx-auto px-5 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-white/40">
            <Logo light />
            <div className="flex items-center gap-5">
              <Link href="/auth/login" className="hover:text-white">{L('Connexion', 'Log in')}</Link>
              <a href={'https://wa.me/' + SUBSCRIBE_WHATSAPP} target="_blank" rel="noopener noreferrer" className="hover:text-white">{L('Nous écrire', 'Contact us')}</a>
              <span>Dakar, {new Date().getFullYear()}</span>
            </div>
          </div>
        </footer>
      </section>
      <ScrollReveal watch={lang} />
    </div>
  );
}
