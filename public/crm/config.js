/* Configuración del CRM.
   Completar con los datos del proyecto de Supabase (Settings › API).
   La clave "anon" es pública por diseño: la seguridad la dan los permisos (RLS) de la base de datos.
   Si se dejan vacíos, el CRM funciona en modo de demostración (datos solo en el navegador). */
window.CRM_CONFIG = {
  supabaseUrl: 'https://wwlqqjhvwycycconpxpu.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind3bHFxamh2d3ljeWNjb25weHB1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0MDM5NTMsImV4cCI6MjExMTk3OTk1M30.7qS1o_paAzKRWEzpWqOkJUDcXaqC5LAtXTMreFFNvDs',
  emailDomain: 'crm.aoramedical.com' // dominio que se agrega cuando alguien escribe solo su usuario
};
