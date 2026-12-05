import {localAnswer} from './tokyo-knowledge.mjs?v=23';
const form=document.querySelector('#tokyo-question-form');
const input=document.querySelector('#tokyo-question');
const answer=document.querySelector('#tokyo-answer');
form.addEventListener('submit',event=>{event.preventDefault();const q=input.value.trim();if(!q)return;answer.textContent=localAnswer(q)||'Bu konuda doğrulanmış bilgim yok. Tokyo Spor Okulu ile WhatsApp üzerinden iletişime geçebilirsiniz.';input.value='';});
document.querySelector('#assistant').addEventListener('close',()=>{input.value='';answer.textContent='Branşlar, adres, kayıt ve iletişim hakkında sorabilirsiniz.';});