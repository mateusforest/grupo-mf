'use client'

import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { MF_LABS_STAGES } from '@/lib/mf-labs/types'
import { GROUP_WHATSAPP_NUMBER, GROUP_WHATSAPP_LABEL, whatsappUrl } from '@/lib/public-contact/whatsapp'

export function MfLabsSubmissionFlow() {
  const [draft, setDraft] = useState({
    name: '',
    project: '',
    stage: '',
    link: '',
    description: '',
  })
  const update = (field: keyof typeof draft, value: string) =>
    setDraft((current) => ({ ...current, [field]: value }))
  const message = [
    'Olá, Grupo MF! Gostaria de apresentar um projeto ao MF Labs.',
    '',
    'Nome: ' + draft.name.trim(),
    'Projeto: ' + draft.project.trim(),
    ...(draft.stage ? ['Momento do projeto: ' + draft.stage] : []),
    ...(draft.link.trim() ? ['Link: ' + draft.link.trim()] : []),
    'Sobre a ideia: ' + draft.description.trim(),
  ].join('\n')

  return (
    <>
      <form
        className="mf-contact-form"
        action={'https://wa.me/' + GROUP_WHATSAPP_NUMBER}
        method="get"
        target="_blank"
        rel="noopener noreferrer"
      >
        <input type="hidden" name="text" value={message} />
        <div className="mf-form-fields">
          <div className="mf-field">
            <label htmlFor="labs-name">Seu nome</label>
            <input
              id="labs-name"
              className="mf-form-input"
              autoComplete="name"
              required
              maxLength={120}
              value={draft.name}
              onChange={(event) => update('name', event.target.value)}
              placeholder="Como podemos chamar você?"
            />
          </div>
          <div className="mf-field">
            <label htmlFor="labs-project">Nome do projeto</label>
            <input
              id="labs-project"
              className="mf-form-input"
              required
              maxLength={120}
              value={draft.project}
              onChange={(event) => update('project', event.target.value)}
              placeholder="Pode ser um nome provisório"
            />
          </div>
          <div className="mf-field">
            <label htmlFor="labs-stage">
              Momento do projeto <span>(opcional)</span>
            </label>
            <select
              id="labs-stage"
              className="mf-form-input"
              value={draft.stage}
              onChange={(event) => update('stage', event.target.value)}
            >
              <option value="">Selecione</option>
              {MF_LABS_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>
          <div className="mf-field">
            <label htmlFor="labs-link">
              Site ou apresentação <span>(opcional)</span>
            </label>
            <input
              id="labs-link"
              className="mf-form-input"
              type="url"
              autoComplete="url"
              maxLength={500}
              value={draft.link}
              onChange={(event) => update('link', event.target.value)}
              placeholder="https://"
            />
          </div>
          <div className="mf-field mf-field-wide">
            <label htmlFor="labs-description">
              Conte um pouco sobre a ideia
            </label>
            <textarea
              id="labs-description"
              className="mf-form-input"
              rows={4}
              required
              maxLength={1500}
              value={draft.description}
              onChange={(event) =>
                update('description', event.target.value)
              }
              placeholder="Qual problema você quer resolver e para quem?"
            />
          </div>
        </div>
        <p id="labs-whatsapp-note" className="mf-form-note">
          O WhatsApp abrirá em uma nova aba com sua apresentação
          preparada. Você revisa e confirma o envio por lá. Se quiser,
          anexe seus arquivos na conversa.
        </p>
        <button
          type="submit"
          className="mf-action-primary"
          aria-describedby="labs-whatsapp-note"
        >
          Continuar no WhatsApp <ArrowUpRight size={17} />
        </button>
      </form>
      <div className="mf-direct-contact">
        <span>Prefere falar diretamente?</span>
        <a
          href={whatsappUrl(
            'Olá! Gostaria de conversar sobre o MF Labs.'
          )}
          target="_blank"
          rel="noopener noreferrer"
        >
          {GROUP_WHATSAPP_LABEL} <ArrowUpRight size={14} />
        </a>
      </div>
    </>
  )
}
