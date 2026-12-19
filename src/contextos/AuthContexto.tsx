import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/servicos/supabase';
import { buscarPerfil } from '@/servicos/perfil';
import type { Perfil } from '@/tipos';
import { traduzirErro } from '@/utilitarios/erros';

interface DadosCadastro {
  nome: string;
  email: string;
  senha: string;
  telefone?: string;
}

interface ValorAuth {
  carregando: boolean;
  sessao: Session | null;
  usuario: User | null;
  perfil: Perfil | null;
  erroPerfil: string | null;
  ehGestor: boolean;
  ehAdminPrincipal: boolean;
  recarregarPerfil: () => Promise<void>;
  entrar: (email: string, senha: string) => Promise<void>;
  cadastrar: (dados: DadosCadastro) => Promise<{ precisaConfirmar: boolean }>;
  entrarComGoogle: () => Promise<void>;
  recuperarSenha: (email: string) => Promise<void>;
  redefinirSenha: (senha: string) => Promise<void>;
  sair: () => Promise<void>;
}

const ContextoAuth = createContext<ValorAuth | null>(null);

const esperar = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

function urlRetorno(caminho: string): string {
  return `${window.location.origin}${caminho}`;
}

export function ProvedorAuth({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true);
  const [sessao, setSessao] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [erroPerfil, setErroPerfil] = useState<string | null>(null);
  const requisicaoAtual = useRef(0);

  const carregarPerfil = useCallback(async (usuarioId: string) => {
    const requisicao = ++requisicaoAtual.current;
    try {
      let encontrado = await buscarPerfil(usuarioId);
      // Pequena tolerância caso o trigger de criação do perfil ainda esteja concluindo.
      for (let tentativa = 0; !encontrado && tentativa < 2; tentativa++) {
        await esperar(700);
        encontrado = await buscarPerfil(usuarioId);
      }
      if (requisicao !== requisicaoAtual.current) return;
      if (encontrado) {
        setPerfil(encontrado);
        setErroPerfil(null);
      } else {
        setPerfil(null);
        setErroPerfil(
          'Seu perfil ainda não foi criado pelo servidor. Aguarde alguns instantes e tente recarregar.',
        );
      }
    } catch (erro) {
      if (requisicao !== requisicaoAtual.current) return;
      setPerfil(null);
      setErroPerfil(traduzirErro(erro));
    }
  }, []);

  useEffect(() => {
    let ativo = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!ativo) return;
        setSessao(data.session);
        setCarregando(false);
        if (data.session?.user) {
          void carregarPerfil(data.session.user.id);
        }
      })
      .catch(() => {
        if (ativo) setCarregando(false);
      });

    const { data: assinatura } = supabase.auth.onAuthStateChange((_evento, novaSessao) => {
      if (!ativo) return;
      setSessao(novaSessao);
      setCarregando(false);
      if (novaSessao?.user) {
        // Adia a chamada para evitar deadlock dentro do callback do Supabase Auth.
        const id = novaSessao.user.id;
        window.setTimeout(() => {
          if (ativo) void carregarPerfil(id);
        }, 0);
      } else {
        requisicaoAtual.current++;
        setPerfil(null);
        setErroPerfil(null);
      }
    });

    return () => {
      ativo = false;
      assinatura.subscription.unsubscribe();
    };
  }, [carregarPerfil]);

  const recarregarPerfil = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.id) await carregarPerfil(data.session.user.id);
  }, [carregarPerfil]);

  const entrar = useCallback(async (email: string, senha: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: senha,
    });
    if (error) throw new Error(traduzirErro(error));
  }, []);

  const cadastrar = useCallback(async (dados: DadosCadastro) => {
    const { data, error } = await supabase.auth.signUp({
      email: dados.email.trim().toLowerCase(),
      password: dados.senha,
      options: {
        emailRedirectTo: urlRetorno('/auth/callback'),
        data: {
          nome: dados.nome.trim(),
          telefone: dados.telefone?.trim() || null,
        },
      },
    });
    if (error) throw new Error(traduzirErro(error));
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      throw new Error('Este e-mail já possui uma conta. Tente entrar ou recuperar a senha.');
    }
    return { precisaConfirmar: !data.session };
  }, []);

  const entrarComGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: urlRetorno('/auth/callback'),
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) throw new Error(traduzirErro(error));
  }, []);

  const recuperarSenha = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: urlRetorno('/redefinir-senha'),
    });
    if (error) throw new Error(traduzirErro(error));
  }, []);

  const redefinirSenha = useCallback(async (senha: string) => {
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) throw new Error(traduzirErro(error));
  }, []);

  const sair = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(traduzirErro(error));
  }, []);

  const valor = useMemo<ValorAuth>(
    () => ({
      carregando,
      sessao,
      usuario: sessao?.user ?? null,
      perfil,
      erroPerfil,
      ehGestor: perfil?.funcao === 'gestor' || perfil?.funcao === 'administrador_principal',
      ehAdminPrincipal: perfil?.funcao === 'administrador_principal',
      recarregarPerfil,
      entrar,
      cadastrar,
      entrarComGoogle,
      recuperarSenha,
      redefinirSenha,
      sair,
    }),
    [
      carregando,
      sessao,
      perfil,
      erroPerfil,
      recarregarPerfil,
      entrar,
      cadastrar,
      entrarComGoogle,
      recuperarSenha,
      redefinirSenha,
      sair,
    ],
  );

  return <ContextoAuth.Provider value={valor}>{children}</ContextoAuth.Provider>;
}

export function useAuth(): ValorAuth {
  const contexto = useContext(ContextoAuth);
  if (!contexto) throw new Error('useAuth deve ser usado dentro de ProvedorAuth.');
  return contexto;
}
