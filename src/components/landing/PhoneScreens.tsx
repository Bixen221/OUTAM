/** Section vitrine : captures du site dans une maquette iPhone (images dans public/apercus/). */
export type Screen = { src: string; t: string; d: string; alt: string };

export default function PhoneScreens({ id, title, sub, screens }: { id?: string; title: string; sub: string; screens: Screen[] }) {
  const cols = screens.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3';
  return (
    <section id={id} className="bg-ink-950 text-white scroll-mt-16 overflow-hidden">
      <div data-reveal className="max-w-6xl mx-auto px-5 py-20 lg:py-28">
        <div className="max-w-2xl md:mx-auto md:text-center">
          <h2 className="font-display font-extrabold text-3xl sm:text-[2.6rem] leading-[1.1] tracking-[-0.01em]">{title}</h2>
          <p className="text-white/55 text-lg mt-4">{sub}</p>
        </div>
        <div className={'mt-12 lg:mt-16 -mx-5 px-5 flex lg:grid gap-6 lg:gap-8 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ' + cols}>
          {screens.map((s, i) => (
            <figure key={s.src} data-reveal-item className={'snap-center flex-shrink-0 w-[72%] sm:w-[44%] lg:w-auto ' + (i % 2 ? 'lg:-translate-y-6' : 'lg:translate-y-4')}>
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
  );
}
