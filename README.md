# aoraMedical · Landing de captación

Landing comercial de aoraMedical (sistema modular desarrollado por Aora) para médicos independientes, consultorios, centros médicos y clínicas en Venezuela. Conversión única: agendar el **Diagnóstico Operativo** sin costo.

## Dos versiones en una sola página

| Versión | URL | Conversión |
| --- | --- | --- |
| General (consultorios, centros y clínicas) | `/` | Botón **Cotizar** y Diagnóstico Operativo. Muestra «aoraMedical Enterprise» con planes institucionales desde $349,99/mes + IVA (equivalente con contratación anual). |
| Médico independiente | `/medico` o `/?para=medico` | Plan de **$59,99/mes + IVA**; plan trimestral ($159,99: equivale a $53,33/mes) y plan anual ($599,99: equivale a $50,00/mes). Formulario de activación. |

- El selector «Para médicos / Para centros y clínicas» de la barra y el botón «Médico independiente» del hero cambian todo el cuerpo de la página.
- Para anuncios dirigidos a médicos, usa directamente `https://TU-DOMINIO/medico` (con tus parámetros `utm_`).
- Los videos de la versión médico están en `public/video/medico/` (grabados con el usuario de una médica y el de su secretaria, con una paciente ficticia).
- El prospecto de la versión médico llega a `FORM_ENDPOINT` con los campos `especialidad` y `plan`. El Apps Script actualizado ya tiene esas columnas.

## Desplegar en Vercel

1. Sube esta carpeta a un repositorio (o arrástrala en vercel.com/new).
2. Vercel detecta Vite automáticamente (`vercel.json` ya está configurado): `npm install` → `npm run build` → carpeta `dist`.

## Antes de publicar: configuración obligatoria

Edita el bloque `CONFIG` al inicio de `src/main.js`:

| Clave | Qué poner | Si se deja vacío |
| --- | --- | --- |
| `WHATSAPP_NUMBER` | Configurado: `584149137107` | Los botones de WhatsApp llevan al formulario |
| `AGENDA_URL` | Enlace de reserva (Calendly, Cal.com, Google Calendar) | El último paso confirma por WhatsApp |
| `FORM_ENDPOINT` | URL que recibe el prospecto como JSON por POST (Google Apps Script, Formspree, Make, CRM) | El prospecto solo viaja por WhatsApp |

## Pendientes de contenido

- **Logo de SINCO Consulting Group:** listo en `public/brand/sinco.svg` (color, fondos claros) y `sinco-white.svg` (fondos oscuros).
- **Capturas reales:** las pantallas del hero, del recorrido del paciente y de los perfiles son maquetas en HTML. Cada una está marcada con un comentario en `index.html`; reemplázalas por capturas de un entorno de demostración con pacientes ficticios.

## Medición

Todos los eventos se envían a `window.dataLayer` (listo para Google Tag Manager / GA4):
`cta_click` (con ubicación y titular visible), `perfil_elegido`, `autodiagnostico_marca`, `recorrido_paso`, `formulario_paso1`, `formulario_paso2`, `lead_enviado`, `cita_agenda_click`, `whatsapp_click`, `faq_abierta`.

## Estructura

```
index.html                 Contenido y estructura (6 secciones + formulario)
src/styles.css             Sistema visual AoraMedical + estilos de la landing
src/main.js                Configuración, titular rotativo, autodiagnóstico, perfiles,
                           recorrido del paciente, formulario en 2 pasos, WhatsApp, medición
public/brand/              Logos e íconos de AoraMedical
scripts/build-standalone.mjs  Genera standalone/AoraMedical_Landing.html (un solo archivo)
```
