import { memo } from 'react';

const NewsletterSection = memo(() => (
  <section className="py-16 bg-[#101013] relative overflow-hidden">
    <div className="absolute inset-0 opacity-10 pointer-events-none bg-gradient-to-r from-purple-500/20 to-cyan-400/20 blur-xl" />
    <div className="container mx-auto px-6 max-w-6xl relative z-10 flex flex-col md:flex-row items-center gap-8 justify-between">
      <div className="max-w-xl text-center md:text-left">
        <h2 className="text-3xl md:text-4xl font-bold text-[#F1F1F1] mb-3">Новые материалы в журнале</h2>
        <p className="text-zinc-400 mb-6">Инструкции по ингредиентам, пропорциям и созданию собственных рецептов.</p>
        <a href="/articles/" className="inline-flex rounded-full px-8 py-3 bg-gradient-to-r from-purple-500 to-cyan-400 text-black font-semibold hover:brightness-110 transition-all">Читать журнал</a>
      </div>
      <img src="/attached_assets/Flux_Dev_a_lush_3d_render_of_A_stylized_artistic_illustration__3-Photoroom_1752879813613.png" alt="Стилизованная иллюстрация коктейля" className="w-48 md:w-60 h-auto object-contain" loading="lazy" width="240" height="240" />
    </div>
  </section>
));

NewsletterSection.displayName = 'NewsletterSection';
export default NewsletterSection;
