# Private Credit document extraction

| Scenario | Expected result |
| --- | --- |
| [Registry](registry.test.ts) | A permitted context binds its installed targets by permanent ID. Missing or renamed members, duplicate registration and unauthorized access give explicit refusals. |
| [Facilities](facilities.test.ts) | The bundled context reads the Najd agreement and amendment. Uncertain and missing terms go to review. |
| [Scanned figures](ocr_review.test.ts) | Verify scanned financial terms and inconsistent principal totals before saving. A retry cannot replace the original quote. |
| [Agreement wording](agreement_wording.test.ts) | Read facility and pricing tables, a benchmark for each facility, limits on amounts, kinds of pledge and attachments. Where the words leave two readings, a person decides. |
| [Changed terms](changed_terms.test.ts) | Read the value a letter changes to, its facility and its days. A change whose value or period is not plain goes to a person. |
| [Proposal](propose.test.ts) | Preserve passages, report conflicts and exclude unsupported languages and faulty candidates. |

[Document import](../../../../../app/tests/approvals/adapters/document_import/_index.md) covers changes to the installation between proposal and save.
