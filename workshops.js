function station(id, title, model, parts, choices) {
  return { id, title, model, parts, steps: [
    ...Object.entries(parts).map(([part, [label, hint]]) => ({
      part, skill: label, prompt: [`Locate the ${label.toLowerCase()} in the model.`], hint,
    })),
    { ...choices, prompt: [choices.prompt], critical: true },
  ] };
}

export const workshops = [
  {
    id: 'pump',
    title: 'Pump maintenance',
    model: 'Centrifugal pump',
    parts: {
      motor: ['Motor', 'Drives the shaft in a centrifugal pump assembly.'],
      coupling: ['Coupling', 'Transfers rotation from the motor to the pump shaft.'],
      housing: ['Pump casing', 'Contains the impeller and directs liquid toward the outlet.'],
      impeller: ['Impeller', 'The rotating vanes transfer energy to the liquid.'],
      cover: ['Front cover', 'Closes the front of this illustrative pump casing.'],
    },
    steps: [
      {
        skill: 'Preparation', critical: true,
        prompt: ['The simulation gives you a pump inspection job. Which status must you confirm before beginning?', 'The previous shift left an incomplete job card. What must be confirmed before simulated disassembly?'],
        options: ['Required isolation and verification have been confirmed', 'The motor looks stationary', 'The previous shift used the pump'],
        answer: 0, hint: 'A stationary machine can still have stored energy. Look for explicit verification in the simulation.',
      },
      {
        skill: 'Component identification', part: 'impeller',
        prompt: ['Select the rotating part with vanes that moves liquid through the pump.', 'Select the internal part that transfers energy directly to the liquid.'],
        hint: 'Open the exploded view and look for the circular component with vanes.',
      },
      {
        skill: 'Power transmission', part: 'coupling',
        prompt: ['Select the part that transfers rotation between the pump and motor.', 'Find the connection between the motor shaft and the pump shaft.'],
        hint: 'Look for the short connector between the blue motor and the pump.',
      },
      {
        skill: 'Final verification', critical: true,
        prompt: ['The virtual assembly is complete. What closes the training job?', 'A second trainee completed the assembly. What evidence is needed before closing the job?'],
        options: ['The workbench looks tidy', 'The simulated verification checklist and findings are recorded', 'The model can be rotated'],
        answer: 1, hint: 'Use the job’s verification checklist and record the outcome.',
      },
    ],
  },
  {
    id: 'quality',
    title: 'Quality inspection',
    model: 'Stepped shaft and caliper',
    parts: {
      journal: ['Bearing journal', 'The machined surface supporting the bearing.'],
      shoulder: ['Shoulder', 'The step that limits axial movement of a mating part.'],
      tip: ['Threaded end', 'This end accepts a fastener in the illustrated assembly.'],
      caliper: ['Caliper', 'Measures outside and inside dimensions using different jaws.'],
    },
    steps: [
      {
        skill: 'Feature identification', part: 'journal',
        prompt: ['Select the bearing journal specified on the drawing.', 'Select the smooth shaft surface supporting the bearing.'],
        hint: 'Look for the broad smooth cylinder between the shoulder and threaded end.',
      },
      {
        skill: 'Instrument selection', part: 'caliper',
        prompt: ['Select the virtual instrument used to check this outside diameter.', 'Choose the measuring instrument for this job card.'],
        hint: 'Look for the instrument with sliding jaws next to the shaft.',
      },
      {
        skill: 'Caliper measurement', type: 'measurement', critical: true,
        prompt: ['Align the outside jaws over the bearing journal, close them until they contact the shaft, and capture the reading.'],
        hint: 'Open the jaws, move to the broad smooth bearing surface, then close them gently until both faces make contact.',
      },
      {
        skill: 'Tolerance decision', type: 'disposition', critical: true,
        prompt: ['Compare your captured measurement against the job card limits. What is your decision?'],
        options: ['Accept for this dimension', 'Accept because it is close to 25 mm', 'Hold as outside the permitted range'],
        hint: 'Compare the reading against both limits on the job card.',
      },
      {
        skill: 'Inspection record',
        prompt: ['What should the inspection record contain?', 'What information lets another inspector verify the decision?'],
        options: ['The measured value, tolerance, part ID, and decision', 'Just the nominal diameter', 'Just the operator name'],
        answer: 0, hint: 'Record the evidence behind your disposition so someone else can review it.',
      },
    ],
  },
  station('concrete', 'Concrete roadwork', 'Concrete pavement cross-section', {
    subbase: ['Subbase', 'The lower layer supports the pavement system.'],
    slab: ['Concrete slab', 'The concrete layer carries traffic loads.'],
    joint: ['Joint', 'Look for the transverse line across the concrete surface.'],
  }, {
    skill: 'Quality release', prompt: 'The inspection record for this simulated slab is incomplete. What is the appropriate decision?',
    options: ['Release it based on appearance', 'Hold the section for review', 'Copy the previous section’s results'],
    answer: 1, hint: 'Release decisions depend on the approved inspection evidence.',
  }),
  station('asphalt', 'Asphalt roadwork (Damber)', 'Asphalt pavement cross-section', {
    base: ['Aggregate base', 'It sits beneath the asphalt layers.'],
    binder: ['Binder course', 'It sits between the aggregate base and the surface course.'],
    surface: ['Surface course', 'This is the top layer exposed to traffic.'],
  }, {
    skill: 'Inspection decision', prompt: 'The job card flags a simulated area with missing compaction records. What should you do?',
    options: ['Accept the area', 'Use another area’s readings', 'Flag the area for inspection'],
    answer: 2, hint: 'Keep the flagged area traceable and request a review.',
  }),
  station('assembly', 'Mechanical assembly', 'Fixture and bracket assembly', {
    fixture: ['Fixture', 'The fixture supports the workpiece.'],
    bracket: ['Mounting bracket', 'The bracket is the part fitted to the fixture.'],
    fastener: ['Fastener', 'The fastener joins the components.'],
  }, {
    skill: 'Part verification', prompt: 'The bracket part number differs from the current job card. What should you do?',
    options: ['Stop and check the part against the current job card', 'Fit it if it looks close', 'Change the job card yourself'],
    answer: 0, hint: 'Verify the correct part before proceeding.',
  }),
  station('panel', 'Electrical panel inspection', 'De-energized training panel', {
    breaker: ['Circuit breaker', 'Find the tall module on the left of the mock panel.'],
    relay: ['Relay', 'Find the central control component.'],
    terminal: ['Terminal block', 'Find the grouped connection points on the right.'],
  }, {
    skill: 'Discrepancy reporting', prompt: 'A label on this simulated panel disagrees with the drawing. What should you record?',
    options: ['Skip the discrepancy', 'Record the location and request a drawing review', 'Change the label from memory'],
    answer: 1, hint: 'Record the exact discrepancy and escalate it for review.',
  }),
  station('warehouse', 'Warehouse picking', 'Picking and dispatch station', {
    rack: ['Pick rack', 'The rack holds the stock raised above the work surface.'],
    carton: ['Pick carton', 'The carton is the package selected for the order.'],
    bay: ['Dispatch bay', 'The marked platform is the dispatch staging position.'],
  }, {
    skill: 'Order accuracy', prompt: 'The picked carton has a different SKU from the order. What should happen next?',
    options: ['Send it if the package looks similar', 'Update the order to match', 'Hold the carton and verify the SKU'],
    answer: 2, hint: 'Verify the product against the actual order before dispatch.',
  }),
];
