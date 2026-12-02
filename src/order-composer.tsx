import { useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Minus, Plus, Search, Send } from 'lucide-react';
import { Dialog } from './ui';
import { money, type State } from './model';
import { canSubmitOrder, catalogProducts } from './order-model';

type Props = {
  state: State; accountId: string; cart: { productId: string; quantity: number }[];
  notes: string; category: string; categories: string[]; pendingAccount: string | null;
  busy: boolean; disabled: boolean; uncertain: boolean; stored: boolean; error: string;
  close: () => void; onAccount: (id: string) => void; onConfirmTransfer: () => void;
  onCancelTransfer: () => void; onCategory: (category: string) => void;
  onAdjust: (id: string, delta: number) => void; onNotes: (notes: string) => void;
  onSend: () => Promise<void>;
};

export function OrderComposer(props: Props) {
  const { state, accountId, cart, notes, category, categories, pendingAccount, busy, disabled, uncertain, error } = props;
  const [search, setSearch] = useState(''), [review, setReview] = useState(false);
  const account = state.accounts.find(a => a.id === accountId);
  const target = state.accounts.find(a => a.id === pendingAccount);
  const table = (id: string) => state.tables.find(t => t.id === id)?.label || '—';
  const identify = (a: typeof account) => a ? `Mesa ${table(a.table_id)} · Assento ${a.seat} · ${a.name}` : 'Selecione a comanda';
  const total = cart.reduce((sum, line) => sum + (state.products.find(p => p.id === line.productId)?.price || 0) * line.quantity, 0);
  const quantity = cart.reduce((sum, line) => sum + line.quantity, 0);
  const products = catalogProducts(state.products, category, search);
  const locked = busy || uncertain || pendingAccount !== null;
  const productsValid = cart.every(line => state.products.some(product => product.id === line.productId && Boolean(product.available)));
  const canSend = !disabled && productsValid && canSubmitOrder(state.accounts, accountId, cart.length, pendingAccount !== null);
  const sendLabel = busy ? 'Confirmando…' : uncertain ? 'Tentar confirmar envio' : 'Enviar para a cozinha';
  const submit = <button className="btn primary full send-order-action" disabled={!canSend} onClick={() => void props.onSend()}><Send size={18}/>{sendLabel}</button>;

  return <Dialog title="Novo pedido" eyebrow="RASCUNHO DO ATENDIMENTO" className="order-entry-dialog" wide onClose={props.close}>
    <div className="order-identity" aria-live="polite"><strong>{account?.name || 'Escolha o cliente'}</strong><span>{account ? `Mesa ${table(account.table_id)} · Assento ${account.seat}` : 'Selecione a comanda antes de enviar.'}</span><small>{uncertain ? 'Envio ainda sem confirmação' : props.stored ? 'Rascunho salvo neste aparelho' : 'Rascunho nesta aba; mantenha-a aberta'}</small></div>
    {pendingAccount !== null && <div className="draft-transfer" role="alert"><AlertTriangle size={21}/><div><strong>Conferir a troca de comanda</strong><p>Este rascunho está em: {identify(account)}.</p><p>Destino escolhido: {identify(target)}. Os itens e as observações serão mantidos.</p><div><button className="btn secondary" disabled={busy} onClick={props.onCancelTransfer}>Manter comanda atual</button><button className="btn primary" disabled={busy || !target || target.status !== 'open'} onClick={props.onConfirmTransfer}>Vincular ao destino</button></div></div></div>}
    {error && <p className="order-send-error" role="alert"><AlertTriangle size={18}/>{error}</p>}
    {!productsValid && <p className="order-send-error" role="alert">Há um produto indisponível ou removido no rascunho. Remova-o antes de enviar.</p>}
    {account?.status === 'paid' && <p className="order-send-error" role="alert">Esta comanda foi encerrada. Confira os itens e escolha uma comanda aberta.</p>}
    <div className={'order-dialog-layout' + (review ? ' reviewing-order' : '')}>
      <div className="order-catalog">
        <label className="field">Cliente e assento<select aria-label="Cliente e assento do pedido" value={account?.status === 'open' ? accountId : ''} disabled={busy || uncertain} onChange={e => props.onAccount(e.target.value)}><option value="" disabled={cart.length > 0 || Boolean(notes.trim())}>Selecione o cliente</option>{state.accounts.filter(a => a.status === 'open').map(a => <option key={a.id} value={a.id}>{identify(a)}</option>)}</select></label>
        <label className="search order-product-search"><Search size={19}/><input type="search" aria-label="Buscar produto para o pedido" placeholder="Buscar prato ou bebida…" value={search} onChange={e => setSearch(e.target.value)}/></label>
        <div className="category-tabs compact">{categories.map(c => <button key={c} className={category === c ? 'active' : ''} aria-pressed={category === c} onClick={() => props.onCategory(c)}>{c}</button>)}</div>
        <div className="catalog-list">{products.map(p => {
          const amount = cart.find(line => line.productId === p.id)?.quantity || 0;
          return <div className={'catalog-product ' + (!p.available ? 'unavailable' : '')} key={p.id}><div><strong>{p.name}</strong><small>{p.available ? p.description : 'Indisponível no momento'}</small><b>{money(p.price)}</b></div>{amount ? <div className="quantity"><button aria-label={'Diminuir ' + p.name} disabled={locked} onClick={() => props.onAdjust(p.id, -1)}><Minus size={18}/></button><span>{amount}</span><button aria-label={'Aumentar ' + p.name} disabled={locked || amount >= 20 || !p.available} onClick={() => props.onAdjust(p.id, 1)}><Plus size={18}/></button></div> : <button className="add-product" aria-label={'Adicionar ' + p.name} disabled={locked || !p.available} onClick={() => props.onAdjust(p.id, 1)}><Plus size={20}/></button>}</div>;
        })}{!products.length && <p className="catalog-empty" role="status">Nenhum produto encontrado. Experimente outro nome ou categoria.</p>}</div>
      </div>
      <div className="order-cart"><h3>Confira o pedido</h3>{cart.length ? <div className="cart-items">{cart.map(line => {
        const p = state.products.find(p => p.id === line.productId);
        return <div key={line.productId}><span><b>{line.quantity}×</b>{p?.name || 'Produto removido'}{p && !p.available && ' · indisponível'}</span><strong>{p ? money(p.price * line.quantity) : '—'}</strong><button className="remove-cart-line" aria-label={'Remover '+(p?.name || 'produto removido')+' do rascunho'} disabled={locked} onClick={()=>props.onAdjust(line.productId,-line.quantity)}>Remover</button></div>;
      })}</div> : <p className="cart-empty">Adicione os itens que o cliente pediu.</p>}
        <label className="field">Observações para a cozinha<textarea maxLength={400} rows={3} value={notes} disabled={locked} onChange={e => props.onNotes(e.target.value)} placeholder="Ex.: sem cebola, ponto da carne…"/></label>
        <div className="cart-total"><span>Total do pedido</span><strong>{money(total)}</strong></div>
        {submit}<p className="cart-note">{identify(account)}. O envio depende da confirmação do servidor.</p>
      </div>
    </div>
    <div className="mobile-order-bar"><span><strong>{quantity} {quantity === 1 ? 'item' : 'itens'}</strong><b>{money(total)}</b></span>{review ? <><button className="btn secondary" onClick={() => setReview(false)}><ArrowLeft size={18}/>Itens</button>{submit}</> : <button className="btn primary review-order-action" disabled={!cart.length} onClick={() => setReview(true)}>Revisar pedido <ArrowRight size={18}/></button>}</div>
  </Dialog>;
}
