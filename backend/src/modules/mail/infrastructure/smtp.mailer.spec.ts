import * as nodemailer from 'nodemailer';
import { SmtpMailer } from './smtp.mailer';

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(),
}));

describe('SmtpMailer TLS servername', () => {
  const createTransport = nodemailer.createTransport as unknown as jest.Mock;

  function resolveOptions(servername: string | undefined) {
    createTransport.mockReset();
    createTransport.mockReturnValue({ sendMail: jest.fn().mockResolvedValue({}) });
    new SmtpMailer({
      host: '185.106.201.62',
      port: 587,
      user: 'user',
      password: 'pass',
      secure: false,
      from: 'Novis <noreply@novis.app>',
      tlsServername: servername,
    });
    return createTransport.mock.calls[0]?.[0] as Record<string, unknown>;
  }

  it('omits the tls block when no servername is configured', () => {
    expect(resolveOptions(undefined)).not.toHaveProperty('tls');
    expect(resolveOptions('')).not.toHaveProperty('tls');
  });

  it('sends the servername so TLS SNI stays valid behind a CDN-proxied host', () => {
    expect(resolveOptions('mail.example.ir')).toMatchObject({
      host: '185.106.201.62',
      port: 587,
      tls: { servername: 'mail.example.ir' },
    });
  });
});