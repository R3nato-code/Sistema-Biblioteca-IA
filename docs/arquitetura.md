# Base Arquitetural do Sistema-Biblioteca-IA

Este documento define os princípios arquiteturais e as diretrizes de integração para o desenvolvimento do sistema.

## 1. Princípios Gerais
- **Separação de Responsabilidades:** O front-end é estritamente para interface e experiência do usuário (UX). Regras de negócio e segurança residem no banco (PostgreSQL/Supabase) ou em Edge Functions.
- **Segurança:** RLS (Row Level Security) é a camada primária.
- **Consistência:** TIMESTAMPTZ e fuso horário America/Sao_Paulo.

## 2. Estrutura de Pastas
- src/: Front-end (React + TS).
- supabase/: Back-end (Migrations, Functions, Tests).
- docs/: Documentação técnica.

## 3. Regra de Ouro
Qualquer alteração de estado no banco deve ser feita via RPC ou Edge Functions.
