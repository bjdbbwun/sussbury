-- ---------------------------------------------------------------------------
-- The certificate-transparency sweep is switched off, not because CT data is
-- private, but because the service in front of it publishes no terms.
--
-- CT logs are public by design (RFC 6962): the names in them are public data and
-- carry no commercial condition. That was the reasoning behind enabling this
-- source, and it is correct about the *logs*. It is not correct about crt.sh,
-- which is a third-party query service with no terms of use published at all -
-- no permission, no prohibition, nothing to point at. Every other feed we run
-- has a written licence with an explicit commercial position; a source with no
-- terms is the one thing we cannot say that about, and the owner has said he will
-- not carry legal risk for a feature.
--
-- The Worker reads this row before every sweep, so the switch is data: when a CT
-- provider with written terms is contracted (Cert Spotter/SSLMate, Censys and
-- Google's own CT tooling all sell one), this becomes one UPDATE plus a URL and a
-- licence line, with no redeploy.
--
-- Safe to re-run.
-- ---------------------------------------------------------------------------

UPDATE public.threat_sources
   SET enabled = FALSE,
       commercial_use = 'forbidden',
       licence = 'crt.sh publishes no terms of use: no licence, no permission and no prohibition. The CT logs behind it are public data, but the query service is a third party with nothing written down.',
       notes = 'Off until a certificate-transparency provider with written commercial terms is contracted. The brand sweep keeps running from the licensed feeds; only the CT angle is paused.'
 WHERE name = 'ct_brand';
