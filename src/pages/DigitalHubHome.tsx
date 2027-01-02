import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Gift,
  Headphones,
  Pause,
  Play,
  ShieldCheck,
  ShoppingCart,
  Tag,
  UploadCloud,
  Zap,
} from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";
import { useSupabaseProducts } from "@/hooks/useSupabaseProducts";
import { useCart } from "@/hooks/useCart";
import { productDescription, productTitle } from "@/lib/i18n";
import { toast } from "sonner";
import { storefrontSections } from "@/data/storefrontSections";
import SectionCard from "@/components/SectionCard";

export default function DigitalHubHome() {
  const catalog = useSupabaseProducts();
  return <StorefrontView {...catalog} />;
}

export function StorefrontView({products, categories: dbCategories, loading}: Pick<ReturnType<typeof useSupabaseProducts>, 'products' | 'categories' | 'loading'>) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const { addToCart } = useCart();
  const [slide, setSlide] = useState(0);
  const [heroHovered, setHeroHovered] = useState(false);
  const [heroFocused, setHeroFocused] = useState(false);
  const heroPaused = heroHovered || heroFocused;
  const [manualPaused, setManualPaused] = useState(false);

  const slides = [
    {
      image: "/images/digzoom/store-hero-lifestyle-v1.webp",
      eyebrow: ar ? "DIGZOOM STORE" : "DIGZOOM STORE",
      title: ar ? "عالمك الرقمي،" : "Your digital world,",
      accent: ar ? "في مكان واحد." : "in one place.",
      text: ar ? "قوالب رقمية وأدوات عمل وخدمات تسويق لمشروعك." : "Digital templates, business tools and marketing services.",
      cta: ar ? "تصفح الأقسام" : "Browse departments",
      href: "#departments",
    },
    {
      image: "/images/digzoom/growth-hero-live-v3.webp",
      eyebrow: ar ? "إدارة المواقع والتسويق" : "WEBSITE & MARKETING",
      title: ar ? "ندير موقعك وحساباتك،" : "We manage your website",
      accent: ar ? "وأنت ركّز على شغلك." : "so you can focus on your business.",
      text: ar ? "نحدّث منتجاتك وعروضك، ونجهّز وننشر محتوى يعرّف الناس بعملك." : "We update your products and offers, and create and publish content that introduces your business.",
      cta: ar ? "شوف خدماتنا" : "Explore our services",
      href: "/marketing",
    },
    {
      image: "/images/digzoom/creator-partner-live.webp",
      eyebrow: ar ? "بيع منتجاتك مع DigZoom" : "SELL WITH DIGZOOM",
      title: ar ? "عندك منتج رقمي؟" : "Have a digital product?",
      accent: ar ? "خلّ الناس يشوفونه." : "Let people discover it.",
      text: ar ? "قالب، ملف جاهز أو تصميم؟ قدّم منتجك للمراجعة وابدأ البيع معنا." : "A template, ready-made file or design? Submit your product for review and start selling with us.",
      cta: ar ? "بيع منتجاتك معنا" : "Sell with us",
      href: "/partners",
    },
  ];

  useEffect(() => {
    if (heroPaused || manualPaused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setSlide(current => (current + 1) % slides.length), 6000);
    return () => window.clearTimeout(timer);
  }, [slide, heroPaused, manualPaused, slides.length]);

  const sortedProducts = [...products].sort(
    (a, b) =>
      Number(b.is_featured) - Number(a.is_featured) ||
      Number(b.is_trending) - Number(a.is_trending) ||
      b.id - a.id,
  );
  const featured = sortedProducts.slice(0, 8);
  const newArrivals = [...products].sort((a, b) => b.id - a.id).slice(0, 8);
  const discounted = sortedProducts.filter(p => typeof p.original_price === "number" && p.original_price > p.price).slice(0, 8);
  const freeProducts = sortedProducts.filter(p => p.price === 0).slice(0, 8);

  const counts = Object.fromEntries(
    dbCategories.map(category => [
      category.slug,
      products.filter(product => product.category_id === category.id).length,
    ]),
  ) as Record<string, number>;

  const add = (product: (typeof products)[0]) => {
    addToCart(product as any);
    toast.success(ar ? "تمت الإضافة إلى السلة" : "Added to cart");
  };

  const current = slides[slide];

  return (
    <main className="min-h-screen overflow-hidden bg-[#f6f7fb] text-slate-950">
      <section className="relative bg-[#f3f0ff] pb-6 pt-24 md:pb-10 md:pt-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div onMouseEnter={() => setHeroHovered(true)} onMouseLeave={() => setHeroHovered(false)} onFocusCapture={() => setHeroFocused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setHeroFocused(false); }} aria-roledescription={ar ? "عرض شرائح" : "carousel"} aria-label={ar ? "اكتشف DigZoom" : "Discover DigZoom"} className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-blue-400/60 via-indigo-300/40 to-violet-500/60 p-[2px] shadow-[0_20px_60px_rgba(79,70,229,.14)]">
            <div className={`relative overflow-hidden rounded-[30px] bg-[#f7f4ff] text-slate-950 ${slide === 0 ? "" : "md:bg-[#11132d] md:text-white"}`}>
            {/* Mobile art uses its own taller crop; desktop keeps the original full banner. */}
            <div aria-hidden="true" className="aspect-[3/2] md:hidden" />
            {slides.map((item, index) => (
              <div key={item.href} aria-hidden={index !== slide} className={`absolute inset-x-0 top-0 aspect-[3/2] overflow-hidden md:inset-0 md:aspect-auto transition-opacity duration-700 ${index === slide ? "opacity-100" : "pointer-events-none opacity-0"}`}>
                <img src={item.image} alt={item.title} style={{ animationPlayState: heroPaused || manualPaused ? "paused" : "running" }} className={`${index === slide ? "digzoom-hero-drift " : ""}${index === 0 ? "h-full w-full object-cover object-left md:object-contain md:object-top" : "h-full w-full object-cover"}`} />
                {index !== 0 && <div className="absolute inset-0 hidden bg-gradient-to-r from-[#11132d]/90 via-[#141633]/65 to-[#161c43]/10 md:block rtl:bg-gradient-to-l" />}
              </div>
            ))}

            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] rounded-[30px] bg-[radial-gradient(ellipse_at_top_left,rgba(96,165,250,.12),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(167,139,250,.14),transparent_50%)] ring-1 ring-inset ring-indigo-200/20" />
            <div className="relative z-10 flex items-end px-5 pb-20 pt-6 sm:px-7 md:min-h-[600px] md:px-10 md:pt-36 lg:px-12">
              <div className={slide === 0 ? "w-full md:ml-auto md:max-w-[43%]" : "max-w-2xl"}>
                {slide !== 0 && <div className="mb-4 inline-flex rounded-full border border-indigo-200 bg-indigo-100 px-3 py-1.5 text-xs font-black tracking-[.06em] md:px-4 md:py-2 md:text-sm md:tracking-[.14em] text-indigo-950 md:border-indigo-200/30 md:bg-black/30 md:text-indigo-100 md:backdrop-blur-xl md:absolute md:top-24">{current.eyebrow}</div>}
                <h1 className="text-[30px] font-black leading-[1.25] tracking-[-.04em] sm:text-4xl md:min-h-[126px] md:text-5xl">
                  {current.title}
                  <span className={`mt-2 block bg-gradient-to-r from-blue-700 via-indigo-700 to-violet-700 bg-clip-text text-transparent ${slide === 0 ? "" : "md:from-blue-300 md:via-indigo-300 md:to-violet-300"}`}>{current.accent}</span>
                </h1>
                <p className={`mt-4 max-w-xl text-base leading-7 md:mt-6 md:min-h-16 md:text-lg md:leading-8 ${slide === 0 ? "text-slate-600" : "text-slate-600 md:text-slate-200"}`}>{current.text}</p>
                <div className="mt-5 flex flex-col gap-3 min-[400px]:flex-row min-[400px]:flex-wrap md:mt-8 md:min-h-14">
                  <Link onClick={slide === 0 ? (event) => { event.preventDefault(); document.getElementById("departments")?.scrollIntoView({ behavior: "smooth", block: "start" }); } : undefined} to={current.href} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 font-black text-white shadow-[0_18px_60px_rgba(59,130,246,.25)] md:min-h-14 md:px-7">
                    {current.cta}<Arrow className="h-5 w-5" />
                  </Link>
                  {slide !== 0 && <Link to="/shop" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-indigo-300 bg-white px-5 font-bold text-slate-900 transition-colors hover:bg-indigo-50 md:min-h-14 md:border-white/30 md:bg-black/40 md:px-7 md:text-white md:backdrop-blur-xl md:hover:bg-black/60">{ar ? "استكشف المتجر" : "Explore store"}</Link>}
                </div>
                <div className={`mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold md:mt-8 md:gap-x-6 md:gap-y-3 md:text-sm ${slide === 0 ? "text-slate-600" : "text-slate-600 md:text-slate-200"}`}>
                  <span className="inline-flex items-center gap-2"><Zap className={`h-4 w-4 text-amber-700 ${slide === 0 ? "" : "md:text-amber-300"}`} />{ar ? "تسليم رقمي" : "Digital delivery"}</span>
                  <span className="inline-flex items-center gap-2"><ShieldCheck className={`h-4 w-4 text-emerald-700 ${slide === 0 ? "" : "md:text-emerald-400"}`} />{ar ? "دفع آمن" : "Secure checkout"}</span>
                  <span className="inline-flex items-center gap-2"><Headphones className={`h-4 w-4 text-cyan-700 ${slide === 0 ? "" : "md:text-cyan-300"}`} />{ar ? "دعم سريع" : "Fast support"}</span>
                </div>
              </div>
            </div>

            <div className="absolute bottom-4 start-6 z-20 flex gap-2 rounded-full border border-indigo-200/60 bg-[#f7f4ff]/95 px-2 shadow-sm backdrop-blur-xl" aria-label={ar ? "التنقل بين الشرائح" : "Slide navigation"}>
              <button onClick={() => setManualPaused(paused => !paused)} aria-label={manualPaused ? (ar ? "تشغيل العرض المتحرك" : "Play slideshow") : (ar ? "إيقاف العرض للقراءة" : "Pause slideshow to read")} title={manualPaused ? (ar ? "تشغيل" : "Play") : (ar ? "إيقاف للقراءة" : "Pause to read")} className="flex h-11 w-11 items-center justify-center rounded-full text-indigo-700 hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700">{manualPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}</button>
              {slides.map((item, index) => <button key={item.href} onClick={() => setSlide(index)} aria-label={`${ar ? "الشريحة" : "Slide"} ${index + 1}`} aria-pressed={index === slide} className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"><span className={`h-2.5 rounded-full transition-all ${index === slide ? "w-8 bg-indigo-600" : "w-2.5 bg-slate-400"}`} /></button>)}
            </div>
            </div>
          </div>
        </div>
      </section>

      <section id="departments" className="scroll-mt-24 bg-white"><div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <a href={ar ? "https://zirrtech.com/" : "https://zirrtech.com/en/"} className="flex flex-col justify-between rounded-3xl bg-slate-950 p-7 text-white hover:bg-slate-900">
            <span className="text-xs font-bold tracking-widest text-lime-300">{ar ? "من مشاريع ديجي زوم" : "A DIGZOOM PLATFORM"}</span>
            <h2 className="my-4 text-3xl font-bold">{ar ? "زر للتقنية" : "ZIRR Tech"}</h2>
            <p className="mb-6 leading-7 text-slate-200">{ar ? "نظّم محادثات العملاء وتابع طلبات البيع مع فريقك من مكان واحد." : "Manage customer conversations and track sales requests with your team in one place."}</p>
            <span className="flex items-center gap-2 font-bold text-lime-300">{ar ? "استكشف المنصة" : "Explore the platform"} <Arrow size={18} /></span>
          </a>
          {storefrontSections.map(section => <SectionCard key={section.slug} section={section} ar={ar} count={counts[section.slug]} />)}
        </div>
      </div></section>

      <section className="bg-white pb-12"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-fuchsia-50 p-7 sm:flex-row sm:items-center sm:p-9"><div><div className="flex items-center gap-2 text-sm font-black text-indigo-700"><Gift size={18}/>{ar ? 'هدايا مجانية من DigZoom' : 'Free DigZoom gifts'}</div><h2 className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl">{ar ? 'قوالب صور ودليل تسويق جاهزة للتنزيل' : 'Visual templates and a marketing guide to download'}</h2><p className="mt-2 text-slate-600">{ar ? 'أربع هدايا أصلية لأصحاب المشاريع، بالعربية والإنجليزية.' : 'Four original gifts for growing businesses, in Arabic and English.'}</p></div><Link to="/freebies" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-700 px-6 font-black text-white hover:bg-indigo-800">{ar ? 'استعرض الهدايا' : 'Explore gifts'}<Arrow size={18}/></Link></div></div></section>

      <section className="border-y border-slate-200 bg-[#f8fafc]">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex gap-3 overflow-x-auto pb-1">
            {[
              ["STC","bg-violet-50 text-violet-700"],
              ["Mobily","bg-sky-50 text-sky-700"],
              ["Zain","bg-emerald-50 text-emerald-700"],
              ["PlayStation","bg-blue-50 text-blue-700"],
              ["Xbox","bg-green-50 text-green-700"],
              ["Microsoft","bg-cyan-50 text-cyan-700"],
              ["Adobe","bg-rose-50 text-rose-700"],
              ["AI","bg-slate-950 text-white"],
            ].map(([name, tone]) => (
              <div key={name} className={`shrink-0 rounded-2xl border border-slate-200 px-5 py-3 text-sm font-black shadow-sm ${tone}`}>{name}</div>
            ))}
          </div>
        </div>
      </section>

      <ProductSection ar={ar} title={ar ? "الأكثر مبيعًا" : "Best sellers"} subtitle={ar ? "مجموعة بارزة من المنتجات المتاحة حاليًا." : "A highlighted selection of products currently available."} products={featured} loading={loading} add={add} lang={lang} />

      <ProductSection ar={ar} title={ar ? "وصل حديثًا" : "New arrivals"} subtitle={ar ? "أحدث المنتجات المضافة إلى متجر DigZoom." : "The latest products added to DigZoom."} products={newArrivals} loading={loading} add={add} lang={lang} />

      <section className="bg-[#f0f3f8]"><div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[30px] border border-fuchsia-400/20 bg-gradient-to-r from-[#310a32] via-[#17112a] to-[#081b3d] p-7 text-white shadow-xl md:p-10">
          <div className="absolute -end-16 -top-20 h-56 w-56 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="relative grid items-center gap-7 lg:grid-cols-[1fr_auto]">
            <div>
              <div className="inline-flex items-center gap-2 text-sm font-black text-fuchsia-300"><Tag className="h-4 w-4" />{ar ? "عروض DigZoom" : "DIGZOOM OFFERS"}</div>
              <h2 className="mt-3 text-3xl font-black md:text-5xl">{ar ? "اكتشف أفضل العروض الرقمية" : "Discover digital offers"}</h2>
              <p className="mt-4 max-w-2xl leading-7 text-slate-300">{ar ? "قسم مخصص للعروض والخصومات والباقات المميزة داخل المتجر." : "A dedicated space for offers, discounts, and highlighted bundles."}</p>
            </div>
            <Link to="/shop?sort=offers" className="inline-flex min-h-14 items-center gap-2 rounded-2xl bg-white px-7 font-black text-[#0a0d14]">{ar ? "شاهد العروض" : "View offers"}<Arrow className="h-5 w-5" /></Link>
          </div>
          {discounted.length > 0 && (
            <div className="relative mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {discounted.slice(0,4).map(product => <ProductCard key={product.id} product={product} ar={ar} lang={lang} add={add} compact />)}
            </div>
          )}
        </div>
      </div></section>


      <section className="bg-white"><div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="overflow-hidden rounded-[32px] border border-violet-400/20 bg-gradient-to-br from-blue-950/70 via-[#111329] to-violet-950/50 p-7 text-white shadow-xl md:p-8">
            <img src="/images/digzoom/growth-hero-live-v3.webp" alt={ar ? "خدمات DigZoom" : "DigZoom services"} className="aspect-[16/8] w-full rounded-[22px] object-cover" loading="lazy" />
            <div className="mt-6">
              <div className="text-sm font-black uppercase tracking-[.18em] text-violet-300">DIGZOOM BUSINESS</div>
              <h2 className="mt-3 text-3xl font-black">{ar ? "إدارة المواقع والتسويق" : "Website & marketing management"}</h2>
              <p className="mt-4 leading-7 text-slate-300">{ar ? "ندير موقعك ومنتجاتك ومحتواك ضمن خدمة مستقلة وواضحة." : "We manage your site, products, and content as a clear standalone service."}</p>
              <Link to="/marketing" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 font-black text-[#090b12]">{ar ? "شاهد الخدمات" : "View services"}<Arrow className="h-4 w-4" /></Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-[32px] border border-cyan-400/20 bg-gradient-to-br from-cyan-950/50 via-[#0d1422] to-blue-950/60 p-7 text-white shadow-xl md:p-8">
            <img src="/images/digzoom/creator-partner-live.webp" alt={ar ? "بيع منتج رقمي عبر DigZoom" : "Sell through DigZoom"} className="aspect-[16/8] w-full rounded-[22px] object-cover" loading="lazy" />
            <div className="mt-6">
              <div className="text-sm font-black uppercase tracking-[.18em] text-cyan-300">DIGZOOM PARTNERS</div>
              <h2 className="mt-3 text-3xl font-black">{ar ? "عندك منتج رقمي؟ بعْه معنا." : "Have a digital product? Sell it with us."}</h2>
              <p className="mt-4 leading-7 text-slate-300">{ar ? "قدّم منتجك للمراجعة وابدأ مسار البيع عبر DigZoom." : "Submit your product for review and start selling through DigZoom."}</p>
              <Link to="/partners" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl bg-cyan-300 px-5 font-black text-[#07111d]"><UploadCloud className="h-4 w-4" />{ar ? "بيع منتجاتك معنا" : "Sell with DigZoom"}<Arrow className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>
      </div></section>

      {freeProducts.length > 0 && <ProductSection ar={ar} title={ar ? "منتجات مجانية" : "Free products"} subtitle={ar ? "منتجات مجانية متاحة حاليًا داخل المتجر." : "Free products currently available in the store."} products={freeProducts} loading={false} add={add} lang={lang} icon={<Gift className="h-6 w-6 text-emerald-300" />} />}

      <section id="digzoom-pass" className="bg-[#f0f3f8]"><div className="mx-auto max-w-7xl scroll-mt-28 px-4 py-16 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-[30px] border border-violet-400/20 bg-gradient-to-r from-violet-950/70 via-[#12142a] to-blue-950/70 p-7 text-white shadow-xl md:p-9">
          <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
            <div>
              <div className="text-sm font-black uppercase tracking-[.18em] text-violet-300">DIGZOOM PASS</div>
              <h2 className="mt-3 text-3xl font-black md:text-4xl">{ar ? "مزايا أكثر داخل DigZoom" : "More value inside DigZoom"}</h2>
              <p className="mt-4 max-w-3xl leading-7 text-slate-300">{ar ? "قسم مخصص للمزايا والعروض والمنتجات الحصرية التي ستنضم إلى تجربة DigZoom." : "A dedicated area for benefits, offers, and exclusive products within the DigZoom experience."}</p>
            </div>
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-violet-400/10 ring-1 ring-violet-300/20"><Gift className="h-9 w-9 text-violet-300" /></div>
          </div>
        </div>
      </div></section>

      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
          {[
            { icon: Zap, title: ar ? "تسليم رقمي" : "Digital delivery", text: ar ? "حسب نوع المنتج" : "By product type" },
            { icon: ShieldCheck, title: ar ? "دفع آمن" : "Secure checkout", text: ar ? "رحلة شراء واضحة" : "A clear buying journey" },
            { icon: Headphones, title: ar ? "دعم سريع" : "Fast support", text: ar ? "قبل وبعد الطلب" : "Before and after purchase" },
            { icon: CheckCircle2, title: ar ? "منتجات مختارة" : "Curated products", text: ar ? "عرض مرتب وواضح" : "Clear product presentation" },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-5">
              <Icon className="h-6 w-6 text-blue-600" />
              <h3 className="mt-4 font-black">{title}</h3>
              <p className="mt-2 text-sm text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function ProductSection({ ar, title, subtitle, products, loading, add, lang, icon }: { ar: boolean; title: string; subtitle: string; products: any[]; loading: boolean; add: (product: any) => void; lang: string; icon?: ReactNode }) {
  return (
    <section className="bg-white"><div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mb-9 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="flex items-center gap-2">{icon}<h2 className="text-3xl font-black md:text-5xl">{title}</h2></div>
          <p className="mt-3 text-slate-500">{subtitle}</p>
        </div>
        <Link to="/shop" className="inline-flex items-center gap-2 font-bold text-blue-600">{ar ? "عرض الكل" : "View all"}<ArrowRight className="h-4 w-4" /></Link>
      </div>
      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{[0,1,2,3,4,5].map(i => <div key={i} className="h-64 animate-pulse rounded-3xl bg-slate-100" />)}</div>
      ) : products.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-[#f8fafc] px-6 py-14 text-center text-slate-500">{ar ? "استكشف القسم لمعرفة أحدث المنتجات." : "Explore the section for the latest products."}</div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{products.map(product => <ProductCard key={product.id} product={product} ar={ar} lang={lang} add={add} />)}</div>
      )}
    </div></section>
  );
}

function ProductCard({ product, ar, lang, add, compact = false }: { product: any; ar: boolean; lang: string; add: (product: any) => void; compact?: boolean }) {
  const hasDiscount = typeof product.original_price === "number" && product.original_price > product.price;
  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl">
      <Link to={`/product/${product.id}`} className="relative block overflow-hidden bg-slate-100">
        <img src={product.image_url || "/images/placeholder.jpg"} alt={productTitle(product, lang)} loading="lazy" className={`w-full object-cover transition duration-500 group-hover:scale-105 ${compact ? "aspect-[16/10]" : "aspect-square"}`} />
        {hasDiscount && <span className="absolute start-3 top-3 rounded-full bg-fuchsia-600 px-2.5 py-1 text-[10px] font-black text-white">{ar ? "خصم" : "SALE"}</span>}
      </Link>
      <div className="p-3 md:p-4">
        <Link to={`/product/${product.id}`}><h3 className="min-h-10 line-clamp-2 text-sm font-black transition group-hover:text-blue-600">{productTitle(product, lang)}</h3></Link>
        {!compact && <p className="mt-2 min-h-8 line-clamp-2 text-xs text-slate-500">{productDescription(product, lang)}</p>}
        <div className="mt-4 flex items-center justify-between gap-2">
          <div>
            <strong className="text-base">{product.price} {ar ? "ر.س" : "SAR"}</strong>
            {hasDiscount && <div className="text-xs text-slate-500 line-through">{product.original_price} {ar ? "ر.س" : "SAR"}</div>}
          </div>
          <button onClick={() => add(product)} aria-label={ar ? "أضف إلى السلة" : "Add to cart"} className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 transition hover:brightness-110"><ShoppingCart className="h-4 w-4" /></button>
        </div>
      </div>
    </article>
  );
}

