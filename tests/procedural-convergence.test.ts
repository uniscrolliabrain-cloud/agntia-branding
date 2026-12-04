import {test} from "node:test";
import assert from "node:assert/strict";
import {describeBrandArtifact} from "../packages/domain/src/procedural.ts";
const base={artifactRef:"a",revisionHash:"a".repeat(64),state:"delivered"};
test("delivery requires matching revision and receipt kind",()=>{
 assert.equal(describeBrandArtifact(base).claim,"unconfirmed");
 for(const receipt of [{kind:"approval",ref:"r",revisionHash:base.revisionHash},{kind:"delivery",ref:"r",revisionHash:"b".repeat(64)}])assert.equal(describeBrandArtifact({...base,receipt}).claim,"unconfirmed");
 assert.equal(describeBrandArtifact({...base,receipt:{kind:"delivery",ref:"r",revisionHash:base.revisionHash}}).claim,"delivered");
});
test("no authority injection",()=>assert.throws(()=>describeBrandArtifact({...base,authorized:true})));
