# Aggiornare il proprio stato dal telefono (webhook)

Ogni amico ha un **token webhook** personale (lo genera `user add`). Le automazioni del telefono (MacroDroid, Tasker, Comandi rapidi di iOS) mandano una richiesta HTTP al server.

- **Indirizzo:** `POST https://<tuo-dominio>/api/webhook/state`
- **Header:** `Authorization: Bearer <token webhook>` e `Content-Type: application/json`
- **Corpo:** uno o più di questi campi

| Campo | Valori |
|---|---|
| `presence` | `home`, `away` |
| `activity` | `idle`, `relaxing`, `working`, `sleeping`, `bathroom`, `eating`, `listening_music` |
| `room` | `living_room`, `bedroom`, `bathroom`, `office`, `kitchen` (facoltativo: se manca, si deduce dall'attività) |

## Esempi

```bash
# Sono andato a dormire
curl -X POST https://<tuo-dominio>/api/webhook/state \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"activity":"sleeping"}'

# Sono uscito di casa
curl -X POST https://<tuo-dominio>/api/webhook/state \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"presence":"away"}'
```

## Risposte

| Codice | Significato |
|---|---|
| 200 | Stato aggiornato (o già uguale) |
| 202 | Accettato, applicato tra qualche secondo (anti-oscillazione) |
| 400 | Dati non validi |
| 401 | Token mancante o sbagliato |

## Regole automatiche

- Chi dorme non viene "svegliato" dalla musica.
- Se parte la musica mentre si è liberi o in relax, l'attività diventa "ascolta musica"; quando la musica si ferma, si torna liberi.
- Rientrando a casa senza indicare un'attività, si torna liberi in soggiorno.
- Cambi di attività più ravvicinati di 3 secondi vengono accorpati: vince l'ultimo.
