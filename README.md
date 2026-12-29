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
3. Start **Assessment** and complete the pump tasks independently. Open **Progress** and expand the attempt to review its evidence.
4. Switch to **Quality inspection**. In the caliper task, open the jaws, slide the tool over the bearing journal, close the jaws until they make contact, and capture the reading. Compare it with the job card limits on the next task.
5. Add or select a different worker profile to record a second assessment. Open **Supervisor** and select a workshop to see the latest comparable result per worker, their readiness, skill gaps, and rank.

Worker profiles and results are stored in the current browser. The supervisor dashboard uses the latest independent assessment for the selected workshop and version. It ranks ready workers first, then sorts by score, with equal ranks for ties. Earlier quality-inspection results remain in the local worker's progress history. The current ranking uses the revised assessment with the measurement task.

Each task carries equal points. Missing a critical task blocks simulated readiness. The rubric and training scenarios are demonstration content for instructor review. The caliper uses simplified jaw contact to teach feature selection, measurement, and tolerance decisions.

## Work remaining

- Validate scenarios and the scoring rubric with a workshop instructor.
- Add headset input and test on physical XR hardware.
- Add authenticated worker and supervisor roles and shared results across devices.
- Validate the caliper exercise against a supervised physical bench task.
