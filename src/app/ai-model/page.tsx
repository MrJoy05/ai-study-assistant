import Link from "next/link";

export default function AiModelPage() {
  return (
    <main className="min-h-screen bg-cyber-bg px-5 py-8 text-cyber-text">
      <section className="mx-auto max-w-4xl">
        <Link className="text-sm font-bold text-cyber-cyan" href="/">
          Volver al asistente
        </Link>
        <div className="cyber-panel mt-5 p-6">
          <h1 className="text-3xl font-black">Informacion sobre el modelo de IA</h1>
          <div className="mt-6 grid gap-5 text-sm leading-7 text-cyber-muted">
            <section>
              <h2 className="text-lg font-black text-cyber-text">Que hace</h2>
              <p>
                El modelo convierte fragmentos de tus PDFs en resumenes, quizzes,
                explicaciones simples, flashcards y mapas mentales.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-black text-cyber-text">Datos procesados</h2>
              <p>
                Procesa el texto relevante del PDF y la pregunta que escribes. No
                necesita embeddings para el modo simple actual, lo que reduce costo
                y consumo de tokens.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-black text-cyber-text">Historial</h2>
              <p>
                Si tienes cuenta, la app puede guardar materiales generados para
                consultarlos despues. Sin cuenta, el flujo funciona como prueba
                local con menos persistencia.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-black text-cyber-text">Limites</h2>
              <p>
                La IA puede omitir contexto, resumir de forma imperfecta o cometer
                errores. Verifica informacion importante con fuentes oficiales,
                clases o bibliografia.
              </p>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}
