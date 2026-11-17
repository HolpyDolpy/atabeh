import test from 'node:test';
import assert from 'node:assert/strict';
import { safeMediaBaseName, validateDeclaredUpload } from '../lib/mediaUploadPolicy.js';

test('admin image policy accepts storefront formats within two megabytes',()=>{
  for(const type of ['image/webp','image/jpeg','image/png']){
    const result=validateDeclaredUpload('image',type,String(2*1024*1024));
    assert.equal(result.ok,true,type);
  }
  assert.equal(validateDeclaredUpload('image','image/gif','100').status,415);
  assert.equal(validateDeclaredUpload('image','image/png',String(2*1024*1024+1)).status,413);
});

test('hero uploads accept browser-ready and mobile QuickTime containers within the limit',()=>{
  assert.equal(validateDeclaredUpload('video','video/mp4',String(40*1024*1024)).ok,true);
  assert.equal(validateDeclaredUpload('video','video/webm','1024').ok,true);
  assert.equal(validateDeclaredUpload('video','video/mp4',null).status,411);
  assert.equal(validateDeclaredUpload('video','video/quicktime','1024').ok,true);
  assert.equal(validateDeclaredUpload('video','video/mp4',String(40*1024*1024+1)).status,413);
});

test('uploaded filenames cannot escape the R2 folder or keep unsafe extensions',()=>{
  assert.equal(safeMediaBaseName('../../my rug.final.php','product-image'),'my-rug-final');
  assert.equal(safeMediaBaseName(' سجادة جميلة .png','product-image'),'product-image');
  assert.equal(safeMediaBaseName('', 'hero-video'),'hero-video');
});
