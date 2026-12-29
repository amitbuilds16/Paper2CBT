import { applyAnswerKey, normalizeModelResponse, ParserResponseSchema, parseAnswerKey } from "./schema.js";

const response = normalizeModelResponse({
  sections: [{ name: "Fixture", questions: [{ number: "1", text: "  Which option? ", options: ["A", null, "B"], type: "bad", answer: undefined, confidence: 3, images: [{ kind: "crop", page: 1, x: 2 }] }] }]
}, [{ page: 1, filename: "fixture.png", mimeType: "image/png", bytes: 10, buffer: Buffer.from("fixture") }]);
const withAnswer = applyAnswerKey(response, "1: B");
ParserResponseSchema.parse(withAnswer);
if (withAnswer.sections[0]?.questions[0]?.answer !== "B") throw new Error("Answer-key mapping failed");
if (parseAnswerKey("Q2 - A,C").get(2)?.toString() !== "A,C") throw new Error("Answer-key parsing failed");
console.log("validation smoke passed", JSON.stringify(withAnswer));
