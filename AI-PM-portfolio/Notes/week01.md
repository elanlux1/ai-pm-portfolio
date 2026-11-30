Here are five clear, structured points refining your original takeaways—ready for a LinkedIn post, presentation slide, or interview talking points:

1. **Prioritize product discovery before coding:** Resist the urge to jump straight into building; thorough discovery ensures you deeply understand the problem and are building the right solution.
2. **Anchor every decision to business goals:** Technical execution only creates value when it directly supports measurable business objectives rather than chasing features for their own sake.
3. **Validate assumptions and stakeholder success criteria upfront:** Explicitly document your core assumptions and align on what "success" looks like with every relevant stakeholder before writing a single line of code.
4. **Use a structured PRD as your project blueprint:** A disciplined Product Requirements Document establishes clear boundaries, requirements, and guardrails so the entire build stays focused and predictable.
5. **Apply the same structure to prompt engineering:** Just as a PRD structures a product, well-structured prompts with explicit schemas and constraints deliver far more reliable, consistent AI outcomes.
6. Evals: Metrics used to measure how well an application performs and where to improve it, both before and after shipping.
     # PM angle: you write the definition of "good" and set the pass mark. The engineers build the test around it.
7. RAG (Retrieval-Augmented Generation): A method for retrieving relevant context to generate accurate answers. First, data is structured, embedded, and stored in a vector database. At runtime, the user's question is converted into a vector to search that database, and the retrieved context is combined with the query to generate the final response.
     # PM decisions: what data goes in, how fresh it must be, and who is allowed to see which documents. Permissions matter a lot in B2B.
8. Agents: Systems instructed to accomplish specific tasks by making decisions—guided by a system prompt—and calling external tools to complete their goals.
     # PM decisions: which tools it gets, what it may do alone, and what needs human approval. This is exactly what you'll design in SiteLine, where every ticket action needs approval.


-------------------------------------------------
  Build Lessons: n8n and RAG (interview stories)
  Nov 27, 2026 · @awunti
-------------------------------------------------  
Five lessons from building real n8n workflows, each with the PM lesson behind it and a version you can use in interviews. Every one of them answers the classic question: "Tell me about a problem you hit and how you solved it."
1. Node types
• Trigger: starts the workflow
• Action: does something (send, create, update)
• Data transformation: reshapes data
• Logic: If, Switch, Wait
Two more you'll use a lot: Merge (joining two branches) and Code (custom transformation).
2. Action node vs. agent tool
The rule: if a step always happens, use a plain node. If it depends on the input, make it a tool the agent can choose to call.
Why it matters: a plain node is predictable, cheaper and testable. It runs every time, in the same way. A tool means the AI decides whether to call it, so it can forget to, or call it when it shouldn't. Only give the AI a choice when the choice genuinely varies.
Interview version: "I keep fixed steps deterministic and only expose a capability as an agent tool when the decision depends on the input. Fewer AI decisions means fewer failure points and easier evals."
3. Loop + Wait for the free-tier limit
What happened: the workflow sent more requests than the free tier allowed.
The fix: a loop that runs one operation at a time, with a Wait node between them. This is called rate limiting (or throttling).
The trade-off: it makes the workflow slower. That's fine for a scheduled job like a daily news email, but not for an urgent alert. Add retry with backoff as well (wait longer after each failure).
Interview version: "I hit the free tier's rate limit, so I batched the calls through a loop with a wait between them. It's slower but reliable, which is acceptable for a scheduled job but not for real-time alerts."
4. HTTP Request for missing integrations
When n8n has no built-in node for a service, call its API directly with the HTTP Request node. That's how the Slack assistant reads Confluence.
Habit: keep API keys in n8n Credentials, never typed into the node or committed to GitHub.
5. The Pinecone dimension bug
What happened: the RAG workflow wouldn't embed files into the Pinecone vector store. The index used an outdated dimension that didn't match the embedding model, and the Pinecone UI couldn't create an index with the right dimension. The fix was to create it from the command line, with an index and a namespace.
Analogy: an embedding turns text into a list of numbers, like GPS coordinates for meaning. Each embedding model produces lists of a fixed length (its dimension). A Pinecone index is a storage box built for one exact length. If the model writes 768 numbers and the box expects 1,536, nothing fits.
The PM lesson: the embedding model and the index are locked together. Switching models later means rebuilding the index and re-embedding every document. That's a real cost decision, so choose the model before you load data.
The B2B link: a namespace is a separate section inside one index. In B2B, that's how you keep each customer's documents apart, so Client A's questions can never retrieve Client B's data. Data isolation is a top concern for B2B buyers, and it's directly relevant to SiteLine.
Interview version: "My RAG pipeline silently failed to embed because the index dimension didn't match my embedding model. The UI couldn't create the right index, so I built it from the CLI with a namespace. Lesson: the embedding model is a one-way door. Pick it before loading data."
Next steps
1.  Save these in notes/week01.md under "Build lessons".
2.  Turn lesson 5 into a LinkedIn post: a real problem you solved beats "I built X".
3.  Answer the open video question: how did Aman Khan define "good output" before building? This feeds the golden set.