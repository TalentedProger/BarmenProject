import { memo, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { BookOpen, Snowflake, Sparkles, WandSparkles } from "lucide-react";
import newYearHero from "@/assets/new_year_hero.png";

interface HeroSectionProps {
  onGetStarted: () => void;
}

const HeroSection = memo(({ onGetStarted }: HeroSectionProps) => {
  const [isSeasonal, setIsSeasonal] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (!autoRotate || isPaused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIsSeasonal(current => !current);
    }, 9000);
    return () => window.clearInterval(timer);
  }, [autoRotate, isPaused]);

  const selectVariant = (seasonal: boolean) => {
    setIsSeasonal(seasonal);
    setAutoRotate(false);
  };

  return (
    <section
      className="pt-20 pb-8 relative isolate overflow-hidden min-h-[75vh] max-[480px]:pb-4"
      aria-label="Создание коктейлей"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsPaused(false);
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-night-blue via-graphite to-charcoal" />
      <div className={`absolute inset-0 pointer-events-none transition-opacity duration-1000 motion-reduce:transition-none ${isSeasonal ? "opacity-100" : "opacity-0"}`}>
        <img src={newYearHero} alt="" className="h-full w-full object-cover object-center" loading="eager" decoding="async" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,8,15,0.88)_0%,rgba(12,9,16,0.72)_46%,rgba(12,8,13,0.54)_100%)] max-md:bg-[linear-gradient(180deg,rgba(8,8,15,0.84)_0%,rgba(12,9,16,0.62)_54%,rgba(10,7,12,0.66)_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#100b12]/65 via-transparent to-[#100b12]/15" />
      </div>
      <div className={`absolute inset-0 pointer-events-none transition-opacity duration-1000 motion-reduce:transition-none ${isSeasonal ? "opacity-0" : "opacity-20"}`}>
        <div className="absolute top-20 left-10 w-64 h-64 bg-neon-purple rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-10 w-80 h-80 bg-neon-turquoise rounded-full blur-3xl" />
      </div>

      <div className="container mx-auto px-8 relative z-10">
        <div className="grid md:grid-cols-2 gap-12 items-center py-24 max-[480px]:py-12 max-[480px]:gap-6">
          <div className="space-y-4 md:pl-8 flex flex-col justify-center max-[480px]:text-center max-[480px]:space-y-3">
            <div className={`overflow-hidden transition-[max-height,opacity,margin] duration-700 motion-reduce:transition-none ${isSeasonal ? "max-h-24 opacity-100 mb-2" : "max-h-0 opacity-0 mb-0"}`} aria-hidden={!isSeasonal}>
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-200/35 bg-amber-100/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-100 backdrop-blur-sm">
                <Snowflake className="h-4 w-4" aria-hidden="true" />
                Новогодняя коллекция · 2027
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-platinum leading-tight max-[480px]:text-2xl md:max-w-[450px] lg:max-w-[500px]">
              Создай свой идеальный коктейль за пару минут
            </h1>
            <p className={`text-sm md:text-base lg:text-lg max-w-2xl leading-relaxed max-[480px]:text-xs max-[480px]:px-2 ${isSeasonal ? "text-white/90" : "text-zinc"}`}>
              Попробуй интерактивный конструктор напитков с реалистичной визуализацией, расчетом крепости и стоимости — всё, как за стойкой бара.
            </p>
            <div className={`overflow-hidden transition-[max-height,opacity,margin] duration-700 motion-reduce:transition-none ${isSeasonal ? "max-h-40 opacity-100 mt-4" : "max-h-0 opacity-0 mt-0"}`} aria-hidden={!isSeasonal}>
              <p className="flex items-start gap-3 text-amber-100/95 text-base md:text-lg max-[480px]:justify-center">
                <Sparkles className="h-5 w-5 mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span>Праздничный вечер начинается с хорошей идеи.</span>
              </p>
              <p className="mt-3 text-sm text-white/75 max-w-md max-[480px]:mx-auto">
                Подберите напиток к новогоднему столу и создайте свой вариант из любимых ингредиентов.
              </p>
            </div>
          </div>

          <div className="relative flex justify-center md:justify-end items-center min-h-[240px] md:min-h-[420px] max-[480px]:mt-2" aria-hidden={isSeasonal}>
            <div className={`relative w-full max-w-sm md:max-w-md lg:max-w-lg transition-[opacity,transform,visibility] duration-700 motion-reduce:transition-none ${isSeasonal ? "opacity-0 invisible scale-95" : "opacity-100 visible scale-100"}`}>
              <img
                src="/attached_assets/Leonardo_Phoenix_10_A_futuristic_interactive_cocktail_creation_0 (1)_1752851226590.png"
                alt="Интерактивное создание коктейля"
                className="hero-image relative z-10"
                loading="eager"
                decoding="async"
                draggable="false"
                width="500"
                height="500"
              />
              <div className="absolute inset-0 bg-gradient-to-br from-cyan-400/20 to-purple-400/20 rounded-full blur-2xl transform scale-75" />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 justify-center items-center mt-12 max-[480px]:mt-6 max-[480px]:gap-3 w-full">
          <Button
            onClick={onGetStarted}
            className="hero-primary-button bg-gradient-to-r from-neon-purple to-electric text-white py-5 text-lg font-semibold rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 relative overflow-hidden w-4/5 max-w-md max-[480px]:py-3 max-[480px]:text-base"
            style={{ boxShadow: "0 0 15px rgba(179, 136, 235, 0.25), 0 8px 20px rgba(0, 0, 0, 0.2)" }}
          >
            <WandSparkles className="mr-2 h-6 w-6 max-[480px]:h-4 max-[480px]:w-4" />
            Начать создание
          </Button>
          <Button
            variant="outline"
            className="hero-secondary-button bg-transparent border-2 border-neon-turquoise text-neon-turquoise py-5 text-lg font-semibold rounded-xl hover:bg-neon-turquoise hover:text-night-blue transform hover:scale-105 transition-all duration-300 shadow-lg shadow-neon-turquoise/20 w-4/5 max-w-md max-[480px]:py-3 max-[480px]:text-base"
            onClick={() => window.location.href = "/catalog"}
          >
            <BookOpen className="mr-2 h-6 w-6 max-[480px]:h-4 max-[480px]:w-4" />
            Каталог рецептов
          </Button>
        </div>

        <div className="mt-8 flex items-center justify-center gap-3" role="group" aria-label="Варианты первого экрана">
          <button type="button" onClick={() => selectVariant(false)} aria-label="Обычный первый экран" aria-pressed={!isSeasonal} className="flex h-9 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            <span className={`h-2.5 rounded-full transition-all duration-300 ${!isSeasonal ? "w-9 bg-neon-turquoise" : "w-2.5 bg-white/45"}`} />
          </button>
          <button type="button" onClick={() => selectVariant(true)} aria-label="Новогодний первый экран" aria-pressed={isSeasonal} className="flex h-9 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            <span className={`h-2.5 rounded-full transition-all duration-300 ${isSeasonal ? "w-9 bg-amber-300" : "w-2.5 bg-white/45"}`} />
          </button>
        </div>
      </div>
    </section>
  );
});

HeroSection.displayName = "HeroSection";

export default HeroSection;
