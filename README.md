# Workshop XR

An adaptive workforce training prototype for Realms 2.0 (IND-03).

## Run locally

Serve the repository root over HTTP. With Node.js installed, run:

```sh
npx --yes serve@14.2.4 .
```

Open the local address printed by the server. The 3D view uses a WebGL-capable browser and loads Three.js from jsDelivr. If 3D is unavailable, the workshop still works with component buttons.

## Try the prototype

1. Open **Pump maintenance**, explore the model, and toggle **Explode view**.
2. Finish guided practice. Try getting one answer wrong and open **Practise missed skills** from the results.
3. Start **Assessment** and complete the four tasks independently. Open **Progress** and expand the attempt to review its evidence.
4. Switch to **Quality inspection** to see the second workshop reuse the same practice and assessment flow.

Assessment results are stored in the current browser. Each task carries equal points in this prototype. Missing an instructor-designated critical task blocks the simulated readiness status. Workshop scenarios and scoring thresholds are demonstration content for review with an instructor before training deployment.

## Work remaining

- Validate scenarios and the scoring rubric with a workshop instructor.
- Add headset input and test on physical XR hardware.
- Add worker accounts, shared results, and a supervisor skills matrix before introducing comparable cohort rankings.
- Extend quality inspection to an interactive measurement exercise and validate it against a supervised bench task.
