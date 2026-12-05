// Requires: npm i govbr-sign express express-session
import express from 'express';
import session from 'express-session';
import { readFile } from 'fs/promises';
import { GovBRSign, GovBRSignError } from 'govbr-sign';

declare module 'express-session' {
  interface SessionData {
    state?: string;
  }
}

const sign = new GovBRSign({
  clientId: process.env.GOVBR_SIGN_CLIENT_ID!,
  clientSecret: process.env.GOVBR_SIGN_CLIENT_SECRET!,
  redirectUri: process.env.GOVBR_SIGN_REDIRECT_URI!,
  environment: 'staging'
});

const app = express();
app.use(session({ secret: 'troque-isto', resave: false, saveUninitialized: false }));

app.get('/assinar', (req, res) => {
  const { url, state } = sign.generateAuthorizationUrl({ mode: 'sign' });
  req.session.state = state;
  res.redirect(url);
});

app.get('/assinar/callback', async (req, res) => {
  if (!req.query.code || !req.session.state || req.query.state !== req.session.state) {
    res.status(400).send('state inválido');
    return;
  }
  delete req.session.state; // state is single-use
  try {
    const { access_token } = await sign.getAccessToken(String(req.query.code));
    const pdf = await readFile('documento.pdf');
    const signed = await sign.signPdf(access_token, pdf, { reason: 'Aprovação' });
    res.type('application/pdf').send(signed);
  } catch (error) {
    if (error instanceof GovBRSignError && error.code === 'INSUFFICIENT_LEVEL') {
      res.redirect('https://confiabilidades.acesso.gov.br/');
      return;
    }
    console.error(error);
    res.status(500).send('Falha ao assinar o documento');
  }
});

app.listen(3000);
