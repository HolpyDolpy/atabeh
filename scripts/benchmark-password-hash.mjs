import {performance} from 'node:perf_hooks';
import {hashPassword,PBKDF2_ITERATIONS} from '../lib/passwordHash.js';

const samples=[];
for(let index=0;index<5;index++){
  const start=performance.now();
  await hashPassword('benchmark-password-123');
  samples.push(performance.now()-start);
}
samples.sort((left,right)=>left-right);
console.log(JSON.stringify({algorithm:'PBKDF2-HMAC-SHA256',iterations:PBKDF2_ITERATIONS,samplesMs:samples.map(value=>Number(value.toFixed(3))),medianMs:Number(samples[2].toFixed(3))},null,2));
