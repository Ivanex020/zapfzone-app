/* =====================================================================
   ZAPFZONE · Backend-Konfiguration
   ---------------------------------------------------------------------
   Hier gehören NUR zwei öffentliche Werte aus Supabase hinein:
     Project Settings → Data API → Project URL        → supabaseUrl
     Project Settings → API Keys → Publishable key    → supabaseKey
       (beginnt mit "sb_publishable_…"; der alte "anon"-Key geht auch)
   Der Publishable/anon Key ist öffentlich und darf im Browser stehen.
   Geschützt werden die Daten durch Row Level Security in der Datenbank.

   NIEMALS hier eintragen: secret key ("sb_secret_…"), service_role key,
   Datenbank-Passwort. Diese Schlüssel gehören nie in GitHub.

   Leer gelassen läuft die App im Gerätemodus: alles bleibt lokal,
   Anmeldung und Synchronisation sind dann ausgeschaltet.
   ===================================================================== */
window.ZZ_CONFIG = {
  supabaseUrl: "https://acvlcpbynnopyxnezroi.supabase.co",
  supabaseKey: "sb_publishable_jnx_DsXYJsmxulYEstSr5A_IQJ8ewFu"
};
