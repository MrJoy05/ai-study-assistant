import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-cyber-bg px-5 py-8 text-cyber-text">
      <section className="mx-auto max-w-4xl">
        <Link className="text-sm font-bold text-cyber-cyan" href="/">
          Volver al asistente
        </Link>
        <div className="cyber-panel mt-5 p-6">
          <h1 className="text-3xl font-black">Politica de privacidad</h1>
          <div className="mt-6 grid gap-5 text-sm leading-7 text-cyber-muted">
            <section>
              <h2 className="text-lg font-black text-cyber-text">Datos recopilados</h2>
              <p>
                La app puede recopilar correo, nombre visible, PDFs subidos,
                fragmentos extraidos, preguntas del estudiante y materiales
                generados. Si no inicias sesion, el uso puede mantenerse local.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-black text-cyber-text">Almacenamiento y uso</h2>
              <p>
                Con cuenta, los datos se guardan en Nhost/Postgres para conservar
                progreso, historial y materiales. Los fragmentos se envian al
                modelo solo cuando solicitas una respuesta.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-black text-cyber-text">Datos de estudiantes</h2>
              <p>
                El sistema debe usarse con datos educativos necesarios. Evita
                subir informacion sensible de terceros. El objetivo es apoyar el
                estudio, no perfilar estudiantes.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-black text-cyber-text">IA y entrenamiento</h2>
              <p>
                Esta app usa Gemini para generar materiales. Desde esta aplicacion
                no se entrenan modelos con tus PDFs ni respuestas. Revisa tambien
                las politicas del proveedor de IA configurado.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-black text-cyber-text">Proteccion y eliminacion</h2>
              <p>
                Las sesiones usan tokens de Nhost y permisos por usuario. Puedes
                solicitar eliminacion de datos al administrador del proyecto o
                implementar un panel de borrado en futuras versiones.
              </p>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}
