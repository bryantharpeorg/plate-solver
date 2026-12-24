// A question before something is lost.
import { also, dismiss, yes, type Question } from "../actions";

export function Ask({ question }: { question: Question }) {
  return (
    <>
      <h2>{question.title}</h2>
      <p>{question.line}</p>
      <div className="buttons">
        <button onClick={yes}>{question.yes}</button>
        {question.also != null && <button onClick={also}>{question.also.label}</button>}
        <button onClick={dismiss}>{question.no}</button>
      </div>
    </>
  );
}
