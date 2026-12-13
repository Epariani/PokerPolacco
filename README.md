# Poker Polacco

Il Poker Polacco nel browser, contro computer che conoscono le probabilità. Ognuno
vede solo le sue carte, ma si chiama su quelle di tutti: si rilancia o si dice
*dubito*. A destra c'è la scala delle 306 chiamate; col calcolatore acceso ogni
gradino si illumina con la probabilità che quella chiamata sia vera.

![Anteprima](anteprima.png)

*Polish Poker (a liar's-poker card game) in the browser, against bots that compute
exact probabilities, with an optional probability calculator. The interface is in
Italian.*

## Come si gioca

- All'inizio ognuno ha una carta. A turno si fa una chiamata più alta della
  precedente oppure si dice *dubito*.
- Le chiamate riguardano tutte le carte sul tavolo: «coppia di 6» è vera se tra tutti
  ci sono almeno due 6.
- Al *dubito* si scoprono le carte: se la chiamata è vera perde chi ha dubitato,
  altrimenti chi l'ha fatta. Chi perde riceve una carta in più e apre il giro dopo;
  alla quinta carta è fuori.
- Dal basso: carta alta, coppia, scala, doppia coppia, tris, full, poker, scala
  colore. Il colore non esiste e la doppia coppia batte la scala.

## Gli avversari

Sono i giocatori della casella 13 del calendario dell'Avvento 2026 (*Poker Polacco*).

| livello | probabilità usata | dubita se la chiamata ha meno di |
|---|---|---|
| Principianti | esatta, date le sole carte in mano | 50% |
| Esperti | anche le chiamate altrui (Bayes + Monte Carlo) | 50% |
| Campioni | anche le chiamate altrui | 50% in due, 40% in tre, 30% in quattro, 20% da cinque in su |

Altrimenti rilanciano sulla chiamata più probabile tra quelle più alte (a parità, la
più alta). Nessuno bluffa di proposito.

## Il calcolatore

- **Solo le tue carte**: probabilità esatta. Le carte degli altri sono un
  sottoinsieme a caso di quelle che non vedi (ipergeometrica multivariata, con
  inclusione-esclusione sui semi per le scale colore).
- **Con le chiamate**: stima su 3000 mani simulate degli altri, pesate con
  0,1<sup>b</sup>, dove *b* è il numero di chiamate che la mano di chi le ha fatte non
  sostiene (chi chiama una carta di solito ce l'ha).
- Il consiglio del campione e i sei rilanci più probabili; un clic su un rilancio, o
  su un gradino della scala, lo prepara come chiamata.

## File

```
index.html      la pagina
style.css       lo stile
js/motore.js    carte, 306 chiamate, probabilità esatte e bayesiane, avversari
                (funziona anche in Node: require("./js/motore.js"))
js/app.js       la partita e l'interfaccia
```

Nessuna dipendenza e nessun server: basta aprire `index.html`, oppure pubblicare la
cartella con GitHub Pages. Le statistiche delle partite restano nel browser
(`localStorage`).
