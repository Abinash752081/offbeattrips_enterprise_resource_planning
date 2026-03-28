const app = require('./index');

const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log('');
  console.log('=======================================');
  console.log('OffbeatTrips ERP Server Started');
  console.log('=======================================');
  console.log(`PORT env: ${process.env.PORT || '(not set)'}`);
  console.log(`Listening on: ${port}`);
  console.log('=======================================');
  console.log('');
});
