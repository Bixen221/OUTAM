import Link from 'next/link';
import Icon from '@/components/Icon';
import AudienceSwitch from '@/components/AudienceSwitch';
import DemoRequest from '@/components/landing/DemoRequest';
import LiveDemo from '@/components/landing/LiveDemo';
import TableTent from '@/components/landing/TableTent';
import HotelLeadForm from '@/components/landing/HotelLeadForm';
import ScrollReveal from '@/components/landing/ScrollReveal';
import { SUBSCRIPTION_PRICE_LABEL, QR_KITS_OFFERED, SUBSCRIBE_WHATSAPP } from '@/lib/plans';

const PAPER_VS_OUTAM = [
  { before: 'Le prix du poisson a monté : on barre au stylo, ou on perd de l’argent sur chaque assiette.', after: 'Vous changez le prix depuis votre téléphone. C’est en ligne tout de suite.' },
  { before: 'Le client commande le mafé, le serveur revient dix minutes après : il n’y en a plus.', after: 'Un plat épuisé sort du menu d’un geste, et revient quand vous voulez.' },
  { before: 'Le plat du jour est écrit sur une ardoise que la moitié de la salle ne voit pas.', after: 'Le plat du jour s’affiche en haut du menu, sur chaque téléphone.' },
  { before: 'Les cartes se tachent et se déchirent. Il faut réimprimer, et repayer.', after: 'Un QR code sur la table suffit. Il ne s’abîme pas quand le menu change.' },
];

const CLIENT_FEATURES = [
  { icon: 'flame', title: 'Le plat du jour en premier', text: 'Ce que vous voulez vendre aujourd’hui apparaît en haut, avant tout le reste.' },
  { icon: 'tag', title: 'Des promos qui s’arrêtent seules', text: 'Un prix barré, une date de fin. À l’heure dite, le prix normal revient sans que vous y pensiez.' },
  { icon: 'utensils', title: 'Une carte lisible par tous', text: 'Noir et blanc, textes contrastés, mode sombre au choix : la carte se lit facilement, même en plein soleil.' },
  { icon: 'search', title: 'Photos et recherche', text: 'Une photo donne envie, la recherche fait gagner du temps quand la carte est longue.' },
];

const OWNER_FEATURES = [
  { icon: 'scan', title: 'Combien de clients regardent votre menu', text: 'Chaque scan est compté : vous savez quels jours et à quelles heures votre salle consulte la carte.' },
  { icon: 'qr', title: 'Votre QR code, prêt à imprimer', text: 'Un modèle OUTAM avec votre logo et votre nom. Téléchargez-le, imprimez-le ou partagez-le, puis collez-le sur les tables, la vitrine, le comptoir.' },
  { icon: 'phone', title: 'Tout depuis votre téléphone', text: 'Pas besoin d’ordinateur. Ajoutez un plat avec sa photo pendant le service, entre deux clients.' },
];

const FAQ = [
  { q: 'Mes clients doivent-ils installer une application ?', a: 'Non. Ils scannent le QR code avec l’appareil photo de leur téléphone, et le menu s’ouvre dans le navigateur. Rien à télécharger.' },
  { q: 'Et si la connexion est lente ?', a: 'Le menu est pensé pour le téléphone et reste léger : pas de vidéo, pas d’application, juste vos plats et vos prix.' },
  { q: 'Je ne suis pas à l’aise avec l’informatique. C’est compliqué ?', a: 'Si vous savez envoyer une photo sur WhatsApp, vous savez ajouter un plat sur OUTAM. Et si vous préférez, on vient vous montrer : demandez une démo.' },
  { q: 'C’est vraiment gratuit ?', a: 'Oui, pour toujours. Pas d’essai qui se termine, pas de limite : tous vos plats, toutes vos catégories et autant de plats du jour que vous voulez.' },
  { q: 'Comment OUTAM gagne de l’argent ?', a: 'Grâce à la publicité. La première année, votre menu n’en affiche aucune. Ensuite, quelques annonces de commerces et de marques s’affichent en bas de votre menu, après vos plats. C’est ce qui permet de laisser OUTAM gratuit pour tous les restaurants.' },
  { q: 'Je peux retirer la publicité ?', a: `La première année, il n’y en a pas. Ensuite, l’abonnement à ${SUBSCRIPTION_PRICE_LABEL} par an retire toute pub de votre menu, avec ${QR_KITS_OFFERED} autocollants QR offerts. L’offre apparaît dans votre tableau de bord au moment où la pub commence, et se paie par Wave, Orange Money ou carte.` },
  { q: 'Mes clients peuvent-ils commander depuis le menu ?', a: 'Non, le menu sert à consulter : vos plats, vos prix, le menu du jour et les promos. Le client commande au serveur, comme d’habitude.' },
  { q: 'Je peux changer mes prix quand je veux ?', a: 'Autant de fois que vous voulez, sans frais. Le changement est visible dès que le client recharge le menu.' },
];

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
function HeroPhone() {
  return (
    <div className="rounded-[2.4rem] bg-[#1C1A17] p-2.5 ring-1 ring-white/10 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.8)] w-[250px] sm:w-[270px]">
      <div className="rounded-[1.9rem] overflow-hidden bg-white text-ink-950">
        <div className="px-3.5 pt-7 pb-1">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-ink-950 text-white font-display font-extrabold flex items-center justify-center flex-shrink-0">C</span>
            <p className="font-display font-extrabold text-[17px] leading-none">Chez Fatou</p>
          </div>
          <div className="mt-3 rounded-xl border border-ink-200 px-2.5 py-1.5 flex items-center gap-1.5 text-[11.5px] text-ink-400"><Icon name="search" size={13} />Rechercher un plat...</div>
          <span className="inline-block mt-2 text-[11px] font-bold text-[#BE123C] border border-[#BE123C] rounded-full px-2.5 py-0.5">En promo (1)</span>
        </div>
        <div className="px-3.5 pt-2 pb-4 text-[12.5px]">
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3">
            <p className="text-[11px] font-bold text-amber-800">Menu du jour</p>
            <div className="flex items-center justify-between gap-2 mt-1"><p className="font-semibold truncate">Soupou kandja</p><span className="font-semibold whitespace-nowrap">2 500 F</span></div>
          </div>
          <p className="font-display font-bold text-[15px] mt-4 mb-1">Plats</p>
          <div className="flex justify-between gap-2 py-1.5"><span className="flex items-center gap-1.5 min-w-0"><span className="text-[10px] font-bold text-white bg-[#BE123C] rounded px-1">−20%</span>Thiéboudienne</span><b className="whitespace-nowrap text-[#BE123C]">2 800 F</b></div>
          <div className="flex justify-between py-1.5"><span>Yassa poulet</span><b>3 000 F</b></div>
          <div className="flex justify-between py-1.5"><span>Mafé</span><b>2 500 F</b></div>
          <p className="font-display font-bold text-[15px] mt-3 mb-1">Boissons</p>
          <div className="flex justify-between py-1.5"><span>Bissap</span><b>500 F</b></div>
          <div className="flex justify-between py-1.5"><span>Bouye</span><b>700 F</b></div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <div className="bg-[#FAF9F6] text-ink-900 overflow-x-clip">
      {/* En-tête */}
      <header className="sticky top-0 z-50 bg-ink-950/90 backdrop-blur-md border-b border-white/5">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" aria-label="OUTAM, accueil" className="hidden sm:block"><Logo light /></Link>
            <Link href="/" aria-label="OUTAM, accueil" className="sm:hidden flex-shrink-0"><img src="/icon.png" alt="" className="w-9 h-9 object-contain" /></Link>
            <AudienceSwitch current="restaurant" />
          </div>
          <nav className="hidden lg:flex items-center gap-7 text-sm text-white/60">
            <a href="#essayer" className="hover:text-white transition-colors">Essayer</a>
            <a href="#tarifs" className="hover:text-white transition-colors">Tarifs</a>
            <a href="#questions" className="hover:text-white transition-colors">Questions</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/auth/login" className="text-sm text-white/80 hover:text-white px-2 sm:px-3 py-2">Connexion</Link>
            <Link href="/auth/signup" className="hidden sm:inline-flex btn-gold !py-2.5">Créer mon menu</Link>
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
              <Icon name="mapPin" size={14} />Fait au Sénégal, pour les restaurants d’ici
            </p>
            <h1 className="font-display font-extrabold text-[2.6rem] leading-[1.04] sm:text-6xl lg:text-[4.2rem] tracking-[-0.02em] mt-6">
              Votre menu, sur le téléphone de chaque client.
            </h1>
            <p className="text-white/65 text-lg leading-relaxed mt-6 max-w-[34rem]">
              Un QR code sur la table, et vos clients voient vos plats, vos prix et le plat du jour.
              Vous changez un prix depuis votre téléphone&nbsp;: c’est à jour tout de suite, sans rien réimprimer.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mt-8">
              <Link href="/auth/signup" className="btn-gold !text-base !py-4 !px-7 !rounded-2xl">Créer mon menu gratuit</Link>
              <DemoRequest className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 text-white font-semibold px-7 py-4 text-base hover:bg-white/5 hover:border-white/30 transition-colors" />
            </div>
            <p className="text-sm text-white/40 mt-5">Gratuit pour toujours, sans limite, et sans pub la première année. Aucune application à installer, ni pour vous ni pour vos clients.</p>
          </div>

          <div className="flex justify-center pb-10 sm:pb-6">
            <div className="relative">
              <div className="animate-pop-in"><HeroPhone /></div>
              <TableTent className="absolute -bottom-10 -right-12 rotate-6 scale-[0.78] origin-bottom-right sm:-right-24 sm:-bottom-4 sm:scale-90 lg:right-auto lg:-left-36 lg:bottom-8 lg:-rotate-6 lg:scale-100 lg:origin-bottom-left" />
            </div>
          </div>
        </div>
      </section>

      {/* Papier vs OUTAM */}
      <section data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28">
        <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em] max-w-2xl md:mx-auto md:text-center">
          Le menu papier vous coûte plus cher que vous ne pensez.
        </h2>
        <p className="text-ink-500 text-lg mt-4 max-w-xl md:mx-auto md:text-center">Ce qui se passe tous les jours dans une salle, et ce que ça devient avec OUTAM.</p>
        <div className="mt-12 border-t border-ink-200 max-w-5xl mx-auto">
          <div className="hidden md:grid grid-cols-2 gap-10 py-3 text-sm text-ink-400 border-b border-ink-200">
            <span className="text-red-600 font-semibold">Avec le menu papier</span><span>Avec OUTAM</span>
          </div>
          {PAPER_VS_OUTAM.map((r, i) => (
            <div key={i} data-reveal-item className="grid md:grid-cols-2 gap-3 md:gap-10 py-6 border-b border-ink-200">
              <p className="text-red-600 flex gap-3"><span className="text-red-500 mt-0.5"><Icon name="x" size={18} /></span>{r.before}</p>
              <p className="font-medium text-ink-900 flex gap-3"><Check />{r.after}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Démo interactive */}
      <section id="essayer" className="bg-ink-50 border-y border-ink-100 scroll-mt-16">
        <div data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28">
          <div className="max-w-2xl mb-10 lg:mb-14 md:mx-auto md:text-center">
            <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em]">Essayez, vous êtes le patron.</h2>
            <p className="text-ink-500 text-lg mt-4">Changez le plat du jour, un prix ou une promo&nbsp;: regardez le menu de votre client changer en même temps.</p>
          </div>
          <LiveDemo />
        </div>
      </section>

      {/* Fonctionnalités */}
      <section data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28">
        <div className="grid lg:grid-cols-2 gap-14 lg:gap-20 max-w-5xl mx-auto">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl">Ce que vos clients voient</h2>
            <div className="mt-8 space-y-7">
              {CLIENT_FEATURES.map(f => (
                <div key={f.title} data-reveal-item className="flex gap-4">
                  <span className="w-11 h-11 rounded-2xl bg-gold-400 text-ink-950 flex items-center justify-center flex-shrink-0"><Icon name={f.icon} size={20} /></span>
                  <div><h3 className="font-semibold text-lg">{f.title}</h3><p className="text-ink-500 mt-1 leading-relaxed">{f.text}</p></div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl">Ce que vous gagnez</h2>
            <div className="mt-8 space-y-7">
              {OWNER_FEATURES.map(f => (
                <div key={f.title} data-reveal-item className="flex gap-4">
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
          <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em] max-w-2xl md:mx-auto md:text-center">Votre menu en ligne ce soir.</h2>
          <p className="text-white/55 text-lg mt-4 max-w-xl md:mx-auto md:text-center">Trois étapes, et votre première table peut scanner.</p>
          <ol className="mt-12 grid md:grid-cols-3 gap-10 md:gap-8 max-w-5xl mx-auto">
            {[
              { t: 'Créez votre compte', d: 'Le nom du restaurant, votre numéro, votre logo si vous en avez un. Deux minutes.' },
              { t: 'Ajoutez vos plats', d: 'Par catégories : plats, boissons, desserts. Un prix, une photo si vous voulez.' },
              { t: 'Posez le QR code', d: 'Imprimez-le et collez-le sur les tables. Vos clients scannent, c’est tout.' },
            ].map((s, i) => (
              <li key={s.t} data-reveal-item className="border-t-2 border-gold-400 pt-5">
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
          <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em]">Gratuit pour tous les restaurants. Pour toujours.</h2>
          <p className="text-ink-500 text-lg mt-3">Pas d’essai qui se termine, pas de limite. Votre première année est sans publicité. Ensuite, OUTAM est financé par la pub, sauf si vous prenez l’abonnement.</p>
        </div>
        <div className="mt-12 grid md:grid-cols-2 gap-5 max-w-4xl mx-auto">
          <div data-reveal-item className="card-lift rounded-3xl border border-ink-200 bg-white p-7 sm:p-8 flex flex-col">
            <h3 className="font-semibold text-lg">Gratuit</h3>
            <p className="font-display font-extrabold text-5xl mt-3">0 F</p>
            <p className="text-ink-500 mt-2">Sans limite de durée. Sans pub la première année, avec pub ensuite.</p>
            <ul className="mt-7 space-y-3.5 flex-1">
              {['Tous vos plats et catégories', 'Plats du jour illimités', 'Photos et promotions', 'Aucune pub la première année', 'QR code à télécharger', 'Nombre de scans du menu'].map(f => <li key={f} className="flex gap-3"><Check />{f}</li>)}
            </ul>
            <Link href="/auth/signup" className="btn-primary !py-3.5 mt-8">Créer mon menu gratuit</Link>
          </div>
          <div data-reveal-item className="card-lift rounded-3xl bg-ink-950 text-white p-7 sm:p-8 flex flex-col relative overflow-hidden">
            <div aria-hidden className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-gold-400/10" />
            <div className="relative flex items-center justify-between gap-3">
              <h3 className="font-semibold text-lg">Sans pub</h3>
              <span className="text-[13px] font-semibold bg-gold-400 text-ink-950 rounded-full px-3 py-1">{QR_KITS_OFFERED} autocollants QR offerts</span>
            </div>
            <p className="relative font-display font-extrabold text-5xl mt-3 text-gold-400">{SUBSCRIPTION_PRICE_LABEL}<span className="text-lg font-semibold text-white/50"> / an</span></p>
            <p className="relative text-white/55 mt-2">À partir de la 2e année. Vos clients ne voient que vos plats.</p>
            <ul className="relative mt-7 space-y-3.5 flex-1">
              {['Tout le plan gratuit', 'Aucune publicité sur votre menu', `${QR_KITS_OFFERED} autocollants QR offerts`, 'Menu sans la mention OUTAM, si vous voulez'].map(f => <li key={f} className="flex gap-3"><Check />{f}</li>)}
            </ul>
            <Link href="/auth/signup" className="btn-gold !py-3.5 mt-8 relative">Commencer gratuitement</Link>
          </div>
        </div>
      </section>

      {/* Hôtels */}
      <section id="hotels" data-reveal className="max-w-6xl mx-auto px-5 pb-20 lg:pb-28 scroll-mt-16">
        <div className="max-w-5xl mx-auto rounded-3xl bg-gold-400 text-ink-950 p-6 sm:p-10 grid lg:grid-cols-[1fr_1.1fr] gap-7 lg:gap-12 items-start">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl">Vous dirigez un hôtel&nbsp;?</h2>
            <p className="mt-3 text-ink-800 leading-relaxed">Découvrez OUTAM Hôtels&nbsp;: un QR code dans chaque chambre pour le livret d’accueil, les demandes des clients et le room service, suivis depuis un seul tableau de bord. Un an d’essai gratuit.</p>
            <Link href="/hotels" className="btn-primary !rounded-full mt-5 inline-flex">Découvrir OUTAM Hôtels</Link>
            <p className="mt-5 text-ink-800 leading-relaxed">Ou laissez vos coordonnées, nous vous appelons pour vous le présenter.</p>
          </div>
          <HotelLeadForm />
        </div>
      </section>

      {/* Questions */}
      <section id="questions" className="bg-white border-y border-ink-100 scroll-mt-16">
        <div data-reveal className="max-w-3xl mx-auto px-5 py-20 lg:py-28">
          <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em] md:text-center">Vos questions</h2>
          <div className="mt-10 border-t border-ink-200">
            {FAQ.map(f => (
              <details key={f.q} data-reveal-item className="group border-b border-ink-200">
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
          <h2 className="font-display font-extrabold text-3xl sm:text-5xl leading-[1.08] tracking-[-0.02em] mt-6 max-w-3xl mx-auto">Vos clients ont déjà le téléphone en main.</h2>
          <p className="text-white/55 text-lg mt-5 max-w-xl mx-auto">Mettez-y votre menu. C’est gratuit, et ça prend moins de temps qu’un service du midi.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-9">
            <Link href="/auth/signup" className="btn-gold !text-base !py-4 !px-8 !rounded-2xl">Créer mon menu gratuit</Link>
            <DemoRequest className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 text-white font-semibold px-7 py-4 text-base hover:bg-white/5 hover:border-white/30 transition-colors" />
          </div>
        </div>
        <footer className="border-t border-white/10">
          <div className="max-w-6xl mx-auto px-5 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-white/40">
            <Logo light />
            <div className="flex items-center gap-5">
              <Link href="/auth/login" className="hover:text-white">Connexion</Link>
              <a href={'https://wa.me/' + SUBSCRIBE_WHATSAPP} target="_blank" rel="noopener noreferrer" className="hover:text-white">Nous écrire</a>
              <span>Dakar, {new Date().getFullYear()}</span>
            </div>
          </div>
        </footer>
      </section>
      <ScrollReveal />
    </div>
  );
}
