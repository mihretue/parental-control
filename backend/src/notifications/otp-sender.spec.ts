import { ConfigService } from '@nestjs/config';
import { AfroMessageOtpSender, otpMessage } from './otp-sender';

describe('AfroMessageOtpSender', () => {
  const config = {
    get: () => ({ afroToken: 'tok', afroIdentifierId: 'id-1', afroSenderName: 'Guardian' }),
  } as unknown as ConfigService;
  const realFetch = global.fetch;
  afterEach(() => (global.fetch = realFetch));

  it('posts the code to AfroMessage in the parent’s language', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => ({ acknowledge: 'success' }) });
    global.fetch = fetchMock as never;
    await new AfroMessageOtpSender(config).send('+251911223344', '123456', 'am');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.afromessage.com/api/send');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toEqual({
      to: '+251911223344',
      message: otpMessage('123456', 'am'),
      from: 'id-1',
      sender: 'Guardian',
    });
    expect(otpMessage('123456', 'am')).toContain('123456');
  });

  it('throws when AfroMessage does not acknowledge', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => ({ acknowledge: 'error' }) }) as never;
    await expect(new AfroMessageOtpSender(config).send('+251911223344', '123456', 'en')).rejects.toThrow();
  });

  it('does not text email addresses', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock as never;
    await new AfroMessageOtpSender(config).send('parent@example.com', '123456', 'en');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
