// @ts-ignore
import { __triggerAuthStateChange, supabase } from '~/lib/supabase';
import '~/store/useAuthStore';
import { companyService, SlugUnavailableError } from './companyService';

const payload = {
  firstName: 'Ana',
  specialization: 'Barbeiro(a)',
  companyName: 'Barbearia Central',
};
const taken = { data: null, error: { code: '23505', message: 'duplicate key companies_slug_key' } };
const saved = { data: { id: 'company-1' }, error: null };

let results: object[];
const upsert = jest.fn();
const update = jest.fn();
const upload = jest.fn();

beforeEach(() => {
  results = [saved];
  upsert.mockImplementation(() => ({ select: () => ({ single: async () => results.shift() }) }));
  update.mockImplementation(() => ({ eq: async () => ({ error: null }) }));
  upload.mockResolvedValue({ data: { path: 'company-1/profile/1.jpg' }, error: null });
  (supabase.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
  (supabase.auth.updateUser as jest.Mock).mockResolvedValue({ error: null });
  (supabase.from as jest.Mock).mockReturnValue({ upsert, update });
  Object.assign(supabase, {
    storage: {
      from: () => ({ upload, getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn/${path}` } }) }),
    },
  });
});

const slugs = () => upsert.mock.calls.map(([row]) => row.slug);

describe('createCompany', () => {
  it('[TDD-11] tenta o próximo endereço quando o primeiro está ocupado', async () => {
    results = [taken, saved];
    await expect(companyService.createCompany(payload)).resolves.toEqual({ id: 'company-1' });
    expect(slugs()).toEqual(['barbearia-central', 'barbearia-central-2']);
  });

  it('[TDD-12] desiste depois de cinco endereços ocupados', async () => {
    results = [taken, taken, taken, taken, taken];
    await expect(companyService.createCompany(payload)).rejects.toBeInstanceOf(SlugUnavailableError);
    expect(upsert).toHaveBeenCalledTimes(5);
  });

  it('[TDD-12] não repete a gravação em outros erros', async () => {
    results = [{ data: null, error: { code: '500' } }];
    await expect(companyService.createCompany(payload)).rejects.toEqual({ code: '500' });
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it('[TDD-11] para se a conta mudar entre as tentativas', async () => {
    results = [taken, saved];
    upsert.mockImplementationOnce(() => ({
      select: () => ({
        single: async () => {
          __triggerAuthStateChange('SIGNED_OUT', null);
          return taken;
        },
      }),
    }));
    await expect(companyService.createCompany(payload)).rejects.toThrow();
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});

describe('uploadProfilePhoto', () => {
  it('[TDD-09] envia a imagem e grava a URL pública', async () => {
    const url = await companyService.uploadProfilePhoto({ companyId: 'company-1', base64: btoa('foto') });
    const [path, body] = upload.mock.calls[0];
    expect(path).toMatch(/^company-1\/profile\/.+\.jpg$/);
    expect(Object.prototype.toString.call(body)).toBe('[object ArrayBuffer]');
    expect(url).toBe('https://cdn/company-1/profile/1.jpg');
    expect(update).toHaveBeenCalledWith({ avatar_url: url });
    expect(supabase.auth.updateUser).toHaveBeenCalledWith({ data: { avatar_url: url } });
  });

  it('[TDD-10] não grava nada quando o envio falha', async () => {
    upload.mockResolvedValue({ data: null, error: { message: 'sem rede' } });
    await expect(
      companyService.uploadProfilePhoto({ companyId: 'company-1', base64: btoa('foto') })
    ).rejects.toEqual({ message: 'sem rede' });
    expect(update).not.toHaveBeenCalled();
  });

  it('[TDD-09] não grava se a conta mudar durante o envio', async () => {
    upload.mockImplementation(async () => {
      __triggerAuthStateChange('SIGNED_OUT', null);
      return { data: { path: 'x' }, error: null };
    });
    await expect(
      companyService.uploadProfilePhoto({ companyId: 'company-1', base64: btoa('foto') })
    ).rejects.toThrow();
    expect(update).not.toHaveBeenCalled();
    expect(supabase.auth.updateUser).not.toHaveBeenCalled();
  });
});

it.each([
  ['a configuração', () => companyService.createCompany(payload)],
  ['a foto', () => companyService.uploadProfilePhoto({ companyId: 'company-1', base64: btoa('foto') })],
])('[TDD-24] não conclui %s se a conta mudar na última gravação', async (_name, run) => {
  (supabase.auth.updateUser as jest.Mock).mockImplementation(async () => {
    __triggerAuthStateChange('SIGNED_OUT', null);
    return { error: null };
  });
  await expect(run()).rejects.toThrow('A conta mudou');
});

it('[TDD-19] falha ao identificar o usuário não é o mesmo que não ter empresa', async () => {
  (supabase.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: null }, error: { message: 'sem rede' } });
  await expect(companyService.getCompanyByOwner()).rejects.toEqual({ message: 'sem rede' });
});
