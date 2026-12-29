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
];
