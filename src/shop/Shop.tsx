import { useEffect, useState } from "react";
import { Check, Coins, Lock, Store } from "lucide-react";
import { buy, chairArt, chairs, coins, items, loadDesk, price, themes, themePrices, type Chair, type Item, type Product, type Theme } from "../cloud/roomArt";
import "./shop.css";
import { tr } from "../i18n";

// Shop section for study room designs and desk items, paid from the shared coin balance.
const art = (name: string) => `./study-room/${name}.webp`;

export function RoomShop() {
  const [desk, setDesk] = useState(() => loadDesk(localStorage)), [wallet, setWallet] = useState(() => coins(localStorage)),
    [notice, setNotice] = useState("");
  useEffect(() => {
    const sync = () => { setDesk(loadDesk(localStorage)); setWallet(coins(localStorage)); };
    addEventListener("medquest:wallet", sync);
    return () => removeEventListener("medquest:wallet", sync);
  }, []);
  const mine: string[] = [...desk.owned, ...desk.themes];
  function get(p: Product, name: string) {
    if (!buy(localStorage, p)) return setNotice(`You need ${(price(p) - coins(localStorage)).toLocaleString()} more coins for ${name}.`);
    setNotice(`${name} is yours.`);
    setDesk(loadDesk(localStorage)); setWallet(coins(localStorage));
  }
  const tag = (p: Product, name: string) => mine.includes(p)
    ? <span className="shop-owned"><Check /> {tr("Owned")}</span>
    : <button className="shop-buy" disabled={wallet < price(p)} onClick={() => get(p, name)}>{wallet < price(p) && <Lock />}<Coins /> {price(p).toLocaleString()}</button>;

  return (
    <div className="shop">
      <section className="shop-hero">
        <div><small>{tr("Shop")}</small><h2>{tr("Make your study room yours")}</h2><p>{tr("Buy room designs for the rooms you host and items for your desk.")}</p></div>
        <strong className="shop-wallet"><Coins /> {wallet.toLocaleString()}</strong>
      </section>
      {notice && <p className="shop-notice" role="status">{notice}</p>}
      <section>
        <h3>{tr("Study room designs")}</h3>
        <p className="shop-hint">{tr("As host, pick any design you own for everyone in your room.")}</p>
        <div className="shop-themes">
          {(Object.keys(themes) as Theme[]).map((t) => (
            <article key={t} className="shop-card">
              <img src={art(t)} alt="" />
              <div><b>{themes[t]}</b>{themePrices[t] === 0 ? <span className="shop-owned"><Check /> {tr("Free")}</span> : tag(t, themes[t])}</div>
            </article>
          ))}
        </div>
      </section>
      <section>
        <h3>{tr("Desk items")}</h3>
        <p className="shop-hint">{tr("One laptop, iPad or books in front of you and a lamp beside it. Place them from My desk in your study room.")}</p>
        <div className="shop-items">
          {(Object.keys(items) as Item[]).map((it) => (
            <article key={it} className={`shop-card${it.endsWith("premium") ? " premium" : ""}`}>
              <img src={art(it)} alt="" />
              <div><b>{items[it].name}</b>{tag(it, items[it].name)}</div>
            </article>
          ))}
        </div>
      </section>
      <section>
        <h3>{tr("Chairs")}</h3>
        <p className="shop-hint">{tr("Every room has its own chair. A chair you buy can be worn in any room, from My desk.")}</p>
        <div className="shop-items">
          {(Object.keys(chairs) as Chair[]).map((c) => (
            <article key={c} className="shop-card">
              <img src={art(chairArt(c))} alt="" />
              <div><b>{chairs[c].name}</b>{desk.chairs.includes(c)
                ? <span className="shop-owned"><Check /> {tr("Owned")}</span>
                : <button className="shop-buy" disabled={wallet < chairs[c].price} onClick={() => get(`chair-${c}`, chairs[c].name)}>{wallet < chairs[c].price && <Lock />}<Coins /> {chairs[c].price.toLocaleString()}</button>}</div>
            </article>
          ))}
        </div>
      </section>
      <a className="shop-go" href="#study-room"><Store /> {tr("Go to your study room")}</a>
    </div>
  );
}
