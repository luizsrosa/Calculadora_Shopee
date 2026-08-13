import Link from 'next/link';

export default function Home() {
  return (
    <div className="wrap">
      <div className="role-switch">
        <Link href="/consultora" className="role-btn">
          <div className="r-title">Sou consultora</div>
          <div className="r-sub">Subir planilha, definir metas e gerar acesso do cliente</div>
        </Link>
        <Link href="/cliente" className="role-btn">
          <div className="r-title">Sou cliente</div>
          <div className="r-sub">Informar meus custos, impostos e confirmar os preços novos</div>
        </Link>
      </div>
      <header className="top">
        <p className="eyebrow">Precificação Shopee</p>
        <h1>Escolha como você vai entrar</h1>
        <p className="sub">
          Se você organiza os produtos e define as metas de lucro, entre como consultora.
          Se recebeu um código de acesso para revisar preços, entre como cliente.
        </p>
      </header>
    </div>
  );
}
